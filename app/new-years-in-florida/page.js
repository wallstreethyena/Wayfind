import { SITE_URL } from "../../lib/site";
import { fitSeoTitle } from "../../lib/seoTitleFit.js";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { siteTodayParts } from "../../lib/siteTime";
import { styleHtml } from "../../lib/styleHtml";
import { nyePageModel } from "../../lib/newYearsEveData";
import { NYE_HUB_DESCRIPTION, NYE_HUB_PATH, NYE_SURFACE, nyeFaqSchema, nyeHubFaq, nyeHubSearchTitleCandidates, nyeHubTitleFor, nyeItemListSchema } from "../../lib/newYearsEve";
import { nyeHolidayFeatured, nyeHolidayTicketRows } from "../../lib/newYearsEveHoliday";
import { nyeThemedRails } from "../../lib/newYearsEveRails";
import { withNyeRowExtras } from "../../lib/newYearsEveExtras";
import CommerceClickBeacon from "../components/CommerceClickBeacon";
import FieldVitals from "../components/FieldVitals";
import HolidayPromoSlot from "../components/HolidayPromoSlot";
import NewsletterSignup from "../components/NewsletterSignup";
import AirportRides from "../components/AirportRides";
import { MAIN_AIRPORT_CODES, airportByCode } from "../../lib/airports.js";
import NewYearsHelp from "../components/NewYearsHelp";
import { pickCharacter, santaSeasonOpen } from "../components/companionCharacter";
import { TicketCardStyles } from "../components/ChristmasTicketCard";
import { TopPicks } from "../components/ChristmasTickets";
import StatewideHolidayHeader, { StatewideHolidayIntro, STATEWIDE_HOLIDAY_HEADER_CSS } from "../components/StatewideHolidayHeader.js";
import { HOLIDAY_TOP_PICKS_CSS } from "../../lib/holidayTopPicks";
import { NYE_BG_GRADIENT, NYE_DOODLE_CSS, NYE_FIREWORKS_TILE_SVG, nyeYearEmblemSvg } from "../../lib/newYearsBackdrop";
import { christmasSvgUrl } from "../../lib/christmasBackdrop";
import NewYearsFireworks from "../components/NewYearsFireworks.js";
import PlanWithFriends from "../components/PlanWithFriends";
import NewYearsHolidayBrowse from "../components/NewYearsHolidayBrowse";
import NewYearsEveRails from "../components/NewYearsEveRails";
import { WF_PLACE_CARD_CSS } from "../components/css";
import SeasonalSearchHub from "../components/SeasonalSearchHub";
import ShareButton from "../components/ShareButton";
import styles from "./experience.module.css";
import theme from "./theme.module.css";
import { GOOGLE_AD_SCRIPT, RESALE_NOTE, RESALE_NOTE_CSS } from "../../lib/resaleNote.js";
import StatewideHolidayQuickLinks from "../components/StatewideHolidayQuickLinks";
import NewYearsBookNight from "../components/NewYearsBookNight";
import { NYE_TOPICS, nyeLiveTopics, nyeTopic, nyeTopicCards, nyeTopicFaq, nyeTopicPath, nyeTopicSummary } from "../../lib/newYearsEveTopics.js";
import { nyeAfterIntro, nyeAfterValentineDay, nyeAfterView } from "../../lib/newYearsAfter.js";
import { loadNyeAfterNearby, loadNyeAfterValentinePicks } from "../../lib/newYearsAfterData.js";
import NewYearsAfterNearby from "../components/NewYearsAfterNearby";

// The model uses the shared hourly event cache. Read it at request time to
// distinguish unavailable local listings from an empty edition.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + NYE_HUB_PATH;
const description = NYE_HUB_DESCRIPTION;
const titleFor = nyeHubTitleFor;
// The <title> twin that fits a phone (<=60 chars including brand, lib/seoTitleFit.js).
const searchTitleFor = (year) => fitSeoTitle(nyeHubSearchTitleCandidates(year), { budget: 50 });
const INITIAL_LIMIT = 18;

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
    title: searchTitleFor(year),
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

// The New Year's page wears the Christmas page's frame (owner 2026-12-02: "the
// design still does not look like the christmas page"): the same top bar with
// the orange Go to Wayfind button, the same compact opening (title, the resale
// note, the top picks row, the short intro, a full width Wayfind button beside
// Share). Its look follows the owner's reference design (2026-12-02): a
// midnight navy sky with gold line fireworks scattered behind everything and
// live gold fireworks going off, the big gold year whose 0 is a HAPPY NEW
// YEAR circle at the top, and cards in deep navy with thin gold outlines: the
// photo on the left with its rank, outlined gold pills and outlined buttons.
// No light string ("remove the lights at the top").
const BURST_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#E9C27A" stroke-width="1.6" stroke-linecap="round"><path d="M12 2v5M12 17v5M2 12h5M17 12h5M4.9 4.9l3.5 3.5M15.6 15.6l3.5 3.5M4.9 19.1l3.5-3.5M15.6 8.4l3.5-3.5"/></svg>`;
const PAGE_CSS = STATEWIDE_HOLIDAY_HEADER_CSS + RESALE_NOTE_CSS + HOLIDAY_TOP_PICKS_CSS + NYE_DOODLE_CSS + `
[data-nye-hub]{--wf-holiday-action-bg:linear-gradient(180deg,#FFE9B8,#E9C27A);--wf-holiday-action-text:#171717;--nye-night:#090909;--nye-surface:#131313;--nye-deep:#0D0D0D;--line:#D9AE5F8C;background:${NYE_BG_GRADIENT}}
[data-nye-hub] .nye-fireworks{position:absolute;inset:0 0 auto;width:100%;height:clamp(22rem,65vh,36rem);height:clamp(22rem,65svh,36rem);z-index:0;pointer-events:none;opacity:.94}
@media(prefers-reduced-motion:reduce){[data-nye-hub] .nye-fireworks{display:none}}
[data-nye-hub] .nye-year-wrap{display:flex;justify-content:center;margin:2px 0 4px;pointer-events:none}
[data-nye-hub] .nye-year{display:block;width:min(64vw,330px);height:auto;filter:drop-shadow(0 0 10px rgba(233,194,122,.28))}
[data-nye-hub] .xm-ask{border-color:#E9C27A;box-shadow:0 6px 18px rgba(233,194,122,.22)}
/* Keep the phone fallback on the Tickets, Filters and Share row until the dock mounts. */
.nye-help-short{display:none}
@media(max-width:520px){.nye-help-full{display:none}.nye-help-short{display:inline}}
[data-nye-hub] .xm-hero h1{text-shadow:0 2px 12px rgba(0,0,0,.9)}
[data-nye-hub] .wf-holiday-quick-links a{border-color:#D9AE5F;color:#FFE6B1;background:rgba(10,10,10,.6)}
[data-nye-hub] .wf-holiday-quick-links a[data-holiday-tickets]{background:linear-gradient(180deg,#FFE9B8,#E9C27A);border-color:#E9C27A;color:#171717}
[data-nye-hub] .xm-picks-label{color:#FFE6B1}
[data-nye-hub] .xm-pick{border:1.5px solid #D9AE5F;background:linear-gradient(165deg,#161616,#0B0B0B);box-shadow:inset 0 0 0 1px rgba(255,230,170,.08),0 8px 22px rgba(0,0,0,.6)}
[data-nye-hub] .xm-pick-photo{background:#0D0D0D;border-bottom-color:#D9AE5F}
[data-nye-hub] .xm-pick-ph{background:linear-gradient(180deg,#1C1C1C,#0D0D0D);color:#E8E2F2}
[data-nye-hub] .xm-pick-meta{color:#D8DCF0}
[data-nye-hub] .xm-pick-from-lbl,[data-nye-hub] .xm-pick-via{color:#C9CDE4}
[data-nye-hub] .xm-pick-amt{text-shadow:0 1px 2px rgba(0,0,0,.7)}
[data-nye-hub] .xm-pick-buy{background:linear-gradient(180deg,#FFE9B8,#E9C27A);color:#171717;border-color:#E9C27A}
main[data-nye-hub] .xm-card{border:1.5px solid #D9AE5F;background:${christmasSvgUrl(NYE_FIREWORKS_TILE_SVG.replace('<svg ', '<svg opacity=".32" '))} right -40px top -30px/420px no-repeat,radial-gradient(ellipse at 100% 0%,rgba(233,194,122,.09),transparent 70%),linear-gradient(160deg,#161616,#0A0A0A);box-shadow:inset 0 0 0 1px rgba(255,230,170,.07),0 12px 28px rgba(0,0,0,.65),0 0 16px rgba(217,174,95,.12)}
main[data-nye-hub] .xm-photo{border-bottom-color:#D9AE5F;background:#0D0D0D}
main[data-nye-hub] .xm-ph,main[data-nye-hub] .xm-tile{background:radial-gradient(ellipse at 50% 30%,rgba(233,194,122,.09),transparent 65%),linear-gradient(150deg,#1C1C1C,#0D0D0D);color:#E9C27A}
main[data-nye-hub] .xm-chip{border:1.5px solid #D9AE5F;background:rgba(10,10,10,.6);color:#F6DEA6}
main[data-nye-hub] .xm-temporal{border:1.5px solid #D9AE5F;background:rgba(10,10,10,.6);color:#F6DEA6}
main[data-nye-hub] .xm-temporal[data-urgency]{background:linear-gradient(180deg,#FFE9B8,#E9C27A);border-color:#E9C27A;color:#171717}
main[data-nye-hub] .xm-card :is(h2,h3){color:#FFFFFF;text-shadow:0 1px 3px rgba(0,0,0,.8)}
main[data-nye-hub] .xm-line{color:#E3E6F5;text-shadow:none}
main[data-nye-hub] .xm-line svg{color:#E9C27A}
main[data-nye-hub] .xm-line:has(.xm-when){color:#FFF6E8}
main[data-nye-hub] .xm-buy{border:1.5px solid #E9C27A;background:linear-gradient(180deg,#FFEBB8,#E9C27A);color:#171717;box-shadow:0 4px 16px rgba(233,194,122,.25)}
main[data-nye-hub] .xm-buybox{border:1.5px solid #E9C27A;background:linear-gradient(180deg,#FFEBB8,#E9C27A)}
main[data-nye-hub] .xm-buybox>.xm-buy{border:0;background:none;box-shadow:none}
main[data-nye-hub] .xm-price,main[data-nye-hub] .xm-note,main[data-nye-hub] .xm-from,main[data-nye-hub] .xm-via{color:#C9CDE4;text-shadow:none}
main[data-nye-hub] .xm-amt{color:#FFF6E8;text-shadow:none}
main[data-nye-hub] .xm-actions>button{border:1.5px solid #D9AE5F;background:rgba(10,10,10,.72);color:#FFF6E8}
main[data-nye-hub] .xm-actions>button svg{color:#E9C27A}
main[data-nye-hub] .xm-actions>button[aria-pressed="true"]{background:linear-gradient(180deg,#FFEBB8,#E9C27A);color:#171717;border-color:#E9C27A}
main[data-nye-hub] .xm-actions>button[aria-pressed="true"] svg{color:#171717}
`;

// The Christmas page's "Top picks with tickets" row: photo, name, when and
// where, the price beside one button, the seller under it. Only listings with
// a real photo (no blank tiles), partner tickets first in the editors' order.
function FeaturedTickets({ rows }) {
  return <TopPicks picks={rows} surface={NYE_SURFACE} labelId="nye-ticket-heading" fallbackText="New Year's Eve" max={8} />;
}

// `topic` (lib/newYearsEveTopics.js): the topic pages (/new-years-in-florida/
// fireworks, /family, /parties ...) render THIS page, in this frame, narrowed to
// the topic's listings (app/new-years-in-florida/[region]/page.js passes it).
// Next.js calls the hub with { params, searchParams } only, so the hub itself
// never gets a topic.
// `area` (owner 2026-12-24, "all of the pages need to match"): an area page
// (/new-years-in-florida/tampa-bay ...) is THIS page too, narrowed to the area's
// listings, with the area's own summary, questions and links.
export default async function Page({ topic: topicSlug = null, area = null } = {}) {
  const model = await nyePageModel({ includeCuratedRows: true, ...(area ? { strict: true } : {}) });
  const year = model.year ?? siteTodayParts().y;
  // From midnight on Jan 1 the night has passed (lib/newYearsAfter.js): the
  // page stays live and leads with what is next instead of an empty list.
  const after = nyeAfterView(model.today);
  const topic = topicSlug ? nyeTopic(topicSlug) : null;
  const title = area ? area.view.title : topic ? topic.h1(year) : titleFor(year);
  const pageDescription = area ? area.view.description : topic ? topic.description(year) : description;
  const pagePath = area ? area.view.path : topic ? nyeTopicPath(topic.slug) : NYE_HUB_PATH;
  // Start time, part of the day and Remind me facts on every card (owner
  // 2026-12-01: work like the Christmas page). Read from each listing's own data.
  const allRows = withNyeRowExtras(nyeHolidayTicketRows(model, { curatedRows: model.curatedRows }), model.all, { today: model.today });
  const rowsById = new Map(allRows.map((row) => [row.id, row]));
  const topicCards = area ? area.view.cards : topic ? nyeTopicCards(topic, model, rowsById) : null;
  const topicIds = topicCards ? new Set(topicCards.map((card) => card.id)) : null;
  const listed = topicIds ? allRows.filter((row) => topicIds.has(row.id)) : allRows;
  const rows = area ? listed.map((row) => (!row.photos.length && area.photosById?.get(row.id) ? { ...row, photos: [area.photosById.get(row.id)] } : row)) : listed;
  // A listing with no photo of its own event or venue shows the designed tile,
  // never a stand in picture (owner 2026-12-24; lib/holidayRows.js photo rule).
  // The same area and topic guides remain open between seasons. Let readers
  // reach them from the hub without implying any past ticket is still on sale.
  const pastHub = after && !topic && !area;
  const liveTopics = pastHub
    ? NYE_TOPICS.map((t) => ({ slug: t.slug, path: nyeTopicPath(t.slug), label: t.nav }))
    : nyeLiveTopics(model, rowsById).filter((t) => t.slug !== topic?.slug);
  const photosById = new Map(rows.filter((row) => row.photos.length).map((row) => [row.id, row.photos[0]]));
  const featured = nyeHolidayFeatured(rows);
  // The editors' ticket order first, then any other partner ticket listing
  // with a real photo, so the row stays full while photos are added.
  const featuredIds = new Set(featured.map((row) => row.id));
  const livePicks = [...featured, ...rows.filter((row) => !featuredIds.has(row.id) && row.cta?.kind === "affiliate" && !row.isFree && row.photos[0])];
  const [afterPicks, afterNearby] = after ? await Promise.all([
    loadNyeAfterValentinePicks(),
    area ? loadNyeAfterNearby({ regionId: area.view.id, today: model.today }) : [],
  ]) : [[], []];
  const picks = after ? afterPicks : livePicks;
  const rails = topic || area ? [] : nyeThemedRails(model.all);
  // The shared dock is available through Jan 1. On this page it opens Wayfind.
  const helpAvailable = santaSeasonOpen(model.today) && pickCharacter(NYE_HUB_PATH, model.today) === "santa";
  const regions = model.regions
    .map((region) => (topicIds ? { ...region, count: rows.filter((row) => row.regionId === region.id).length } : region))
    .filter((region) => region.count > 0);
  const elsewhere = topicIds ? rows.filter((row) => row.regionId === "elsewhere").length : model.elsewhere.length;
  const areaOptions = elsewhere ? [...regions, { id: "elsewhere", label: "Elsewhere in Florida", count: elsewhere }] : regions;
  // An area page links to the other areas; the hub and topic pages to every area they list.
  const regionLinks = pastHub ? model.regions : (area ? model.regions.filter((region) => region.id !== area.view.id) : regions).filter((region) => region.hasPage);
  const sarasotaArea = regions.find((region) => region.id === "sarasota-bradenton");
  const sarasotaArticle = year === 2026 ? sarasotaArea?.blog : null;
  const relatedArticles = area ? [] : regions.filter((region) => (
    region === sarasotaArea ? sarasotaArticle && !region.hasPage : region.blog
  ));
  const itemList = nyeItemListSchema(area ? topicCards : (topicCards || model.all).slice(0, INITIAL_LIMIT), { siteUrl: SITE_URL, name: title, url: SITE_URL + pagePath });
  const faq = after ? [] : area ? area.faq : topic ? nyeTopicFaq(topic, topicCards, model) : nyeHubFaq(model);
  const crumb = area ? "New Year's Eve in " + area.view.label : topic ? topic.h1(year) : null;
  const breadcrumbs = crumb ? { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "New Year's Eve in Florida", item: URL_ },
    { "@type": "ListItem", position: 3, name: crumb, item: SITE_URL + pagePath },
  ] } : null;
  const faqSchema = nyeFaqSchema(faq);

  return (
    <main className={theme.page} data-nye-hub="" data-wf-own-theme="" {...(area ? { "data-nye-region": area.view.id } : {})}>
      <script dangerouslySetInnerHTML={{ __html: GOOGLE_AD_SCRIPT }} />
      <style dangerouslySetInnerHTML={styleHtml(PAGE_CSS)} />
      <TicketCardStyles />
      {rails.length ? <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} /> : null}
      {itemList.numberOfItems ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} /> : null}
      {faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} /> : null}
      {breadcrumbs ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }} /> : null}
      <CommerceClickBeacon surface={NYE_SURFACE} />
      <FieldVitals />
      <div className="nye-doodles" aria-hidden="true" />
      <div className="nye-sparkles" aria-hidden="true" />
      <NewYearsFireworks />
      <StatewideHolidayHeader />
      <div className={theme.content}>
        <div className="xm-main">
          <div className="nye-year-wrap" dangerouslySetInnerHTML={{ __html: nyeYearEmblemSvg(after ? after.newYear : year + 1) }} />
          <StatewideHolidayIntro title={crumb ? title : <>New Year&rsquo;s Eve in Florida {year}</>} titleId="nye-title" id="nye-hero"
            summary={after ? nyeAfterIntro(after, area ? area.view.label : "Florida") : area ? area.summary : topic ? nyeTopicSummary(topic, topicCards) : "Fireworks, early family countdowns and parties across Florida on December 31. Online ticket picks come first."}
            notice={<p className="xm-resale" data-resale-note="">{RESALE_NOTE}</p>}
            quickLinks={<StatewideHolidayQuickLinks ticketsId={picks.some((row) => row.photos?.[0]) ? "xm-top-picks" : after ? null : "nye-listings"} filtersId={after ? null : "nye-filters-trigger"} />}
            actions={<>
              {helpAvailable ? <NewYearsHelp className="xm-ask" /> : null}
              <div className="xm-share">{area ? area.share : topic
                ? <ShareButton url={pageShareUrl(pagePath)} title={title} text={pageDescription} tone="dark" label="Share" event="page_share" meta={{ surface: NYE_SURFACE, topic: topic.slug }} />
                : <ShareButton url={pageShareUrl("/new-years-in-florida")} title={title} text={description} tone="dark" label="Share" event="page_share" meta={{ surface: NYE_SURFACE }} />}</div>
            </>}>
            <FeaturedTickets rows={picks} />
          </StatewideHolidayIntro>
        </div>
        <div className={styles.frame}>
          {model.degraded ? <div className={styles.browseIntro}><p role="status">Some local listings are temporarily unavailable.</p></div> : null}
          {after ? <section className={styles.more} aria-labelledby="nye-after-next" data-nye-after="">
            <h2 id="nye-after-next">Valentine&rsquo;s Day is next</h2>
            <p style={{ fontSize: 14, lineHeight: 1.55, color: "#D8DCF0", margin: "8px 0 0" }}>Valentine&rsquo;s Day {after.newYear} is {nyeAfterValentineDay(after)}. Sunset cruises, dinners for two and shows are on the Valentine&rsquo;s page, with tickets.</p>
            <ul>
              <li><a href="/valentines-day-in-florida" data-nye-after-link="valentines">Valentine&rsquo;s Day {after.newYear} in Florida</a></li>
              <li><a href="/this-weekend" data-nye-after-link="weekend">This weekend in Florida</a></li>
              <li><a href="/florida-events/january" data-nye-after-link="january">January events in Florida</a></li>
            </ul>
          </section> : null}
          {after && area ? <NewYearsAfterNearby picks={afterNearby} place={area.view.label} /> : null}
          {after ? null : <>
          {/* Group Vote above the list, as on Christmas (holiday page standard, owner 2026-12-24). */}
          <PlanWithFriends surface={NYE_SURFACE} title="Going with friends? Let the group pick." sub="Pick a few New Year's Eve spots, send one link to your group text, and everyone votes on the plan. Friends vote without an account." style={{ margin: "16px 0 22px" }} />
          <NewYearsHolidayBrowse rows={rows} regions={areaOptions} sharePath={pagePath} initialLimit={INITIAL_LIMIT}
            signup={<NewsletterSignup source="new-years" theme="nye" back={pagePath} heading="Never miss a holiday weekend" style={{ padding: 0, margin: "4px 0", maxWidth: "none" }} />} />
          {area?.freeShows.length ? (
            <section className={styles.more} aria-labelledby="free-shows">
              <h2 id="free-shows">Free New Year&rsquo;s Eve fireworks in {area.view.label}</h2>
              {area.freeShows.map((show) => <p key={show.href} style={{ fontSize: 14, lineHeight: 1.55, color: "#D8DCF0", margin: "10px 0 0" }}>
                <strong style={{ color: "#FFF6E8" }}>{show.label}</strong><br />{show.detail}{" "}<a href={show.href}>Official event details</a>
              </p>)}
            </section>
          ) : null}
          {area ? <NewYearsBookNight region={area.view.id} today={model.today} year={year} heading={`Book the rest of your night in ${area.view.label}`} id="nye-region-book" />
            : <NewYearsBookNight regions={regions.map((region) => region.id)} topic={topic?.slug || null} today={model.today} year={year}
              heading={topic ? "Book the rest of the night" : "Book the rest of your New Year's Eve"} />}
          </>}
          <HolidayPromoSlot surface="new-years-in-florida" today={model.today} />
          {liveTopics.length ? (
            <nav className={styles.regionNav} aria-label="New Year's Eve plans by kind" data-nye-topic-nav="">
              <h2>{pastHub ? <>New Year&rsquo;s Eve guides by activity</> : crumb ? <>More New Year&rsquo;s Eve plans</> : <>Find your kind of New Year&rsquo;s Eve</>}</h2>
              <ul>
                {crumb ? <li><a href={NYE_HUB_PATH}>All plans</a></li> : null}
                {liveTopics.map((t) => <li key={t.slug}><a href={t.path}>{t.label}</a></li>)}
              </ul>
            </nav>
          ) : null}
          <nav className={styles.regionNav} aria-label="New Year's Eve guides by area" data-nye-area-nav="">
            <h2>{regionLinks.length > 1 ? <>Explore New Year&rsquo;s Eve by area</> : <>Plan your night</>}</h2>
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
          {/* Flying in for New Year's (owner 2026-12-16). Below the rails; changes none of the standard pieces. */}
          <AirportRides airports={MAIN_AIRPORT_CODES.map(airportByCode)} surface="nye_airports" kicker={after ? "Flying into Florida?" : "Flying in for New Year's?"} title="Rent a car or book your airport ride" style={{ margin: "22px 0" }} />
          {faq.length ? (
            <section className={styles.more} aria-labelledby="nye-faq-heading" data-nye-faq="" data-nye-region-faq={area ? "" : undefined}>
              <h2 id="nye-faq-heading">{area ? <>New Year&rsquo;s Eve in {area.view.label}</> : topic ? title : <>New Year&rsquo;s Eve {year} in Florida</>}: common questions</h2>
              {faq.map((item) => (
                <div key={item.q} style={{ marginTop: 12 }}>
                  <h3 style={{ fontSize: 15.5, fontWeight: 700, color: "#FFF6E8", margin: "0 0 4px" }}>{item.q}</h3>
                  <p style={{ fontSize: 14, lineHeight: 1.55, color: "#D8DCF0", margin: 0 }}>{item.a}</p>
                </div>
              ))}
            </section>
          ) : null}
          <section className={styles.more} aria-labelledby="nye-more">
            <h2 id="nye-more">More New Year&rsquo;s Eve &amp; early 2027 ideas</h2>
            <ul>
              {(area?.links || []).map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}
              <li><a href="/florida/this-weekend">This weekend in Florida: upcoming holiday events</a></li>
              {relatedArticles.map((region) => <li key={region.id}><a href={region.blog.href}>{region.blog.label}</a></li>)}
              <li><a href="/christmas-in-florida">Christmas lights and holiday outings in Florida</a></li>
              <li><a href="/valentines-day-in-florida">Valentine&rsquo;s Day 2027 in Florida</a></li>
              <li><a href="/florida-events/january">January 2027 events in Florida</a></li>
              <li><a href="/festivals-in-florida">Festivals in Florida 2027</a></li>
              <li><a href="/spring-break-in-florida">Spring break 2027 in Florida</a></li>
              <li><a href="/florida/weekend/gasparilla-tampa">Gasparilla 2027 weekend plan in Tampa</a></li>
              <li><a href="/florida/weekend/manatees-crystal-river">Manatee season 2027 weekend in Crystal River</a></li>
              <li><a href="/reports/florida-free-things-to-do-index-2027">Florida Free Things to Do Index 2027</a></li>
              <li><a href="/grand-openings">New Florida grand openings</a></li>
            </ul>
          </section>
          <p className="xm-resale-foot" data-resale-footnote="">{RESALE_NOTE}</p>
        </div>
        {year === 2026 && !crumb ? <SeasonalSearchHub slug="new-years-in-florida" today={model.today} className={styles.guide} seoOnly /> : null}
      </div>
    </main>
  );
}
