import { SITE_URL } from "../../lib/site";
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
import { TicketCardStyles } from "../components/ChristmasTicketCard";
import { TopPicks } from "../components/ChristmasTickets";
import { StatewideHolidayIntro, STATEWIDE_HOLIDAY_HEADER_CSS } from "../components/StatewideHolidayHeader";
import { HOLIDAY_TOP_PICKS_CSS } from "../../lib/holidayTopPicks";
import { NYE_BG_GRADIENT, NYE_DOODLE_CSS, NYE_FIREWORKS_TILE_SVG, nyeYearEmblemSvg } from "../../lib/newYearsBackdrop";
import { christmasSvgUrl } from "../../lib/christmasBackdrop";
import NewYearsFireworks from "../components/NewYearsFireworks.js";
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

// The New Year's page wears the Christmas page's frame (owner 2026-12-02: "the
// design still does not look like the christmas page"): the same top bar with
// the orange Go to Wayfind button, the same compact opening (title, the resale
// note, the top picks row, the short intro, a full width Ask Santa beside
// Share). Its look follows the owner's reference design (2026-12-02): a
// midnight navy sky with gold line fireworks scattered behind everything and
// live gold fireworks going off, the big gold year whose 0 is a HAPPY NEW
// YEAR circle at the top, and cards in deep navy with thin gold outlines: the
// photo on the left with its rank, outlined gold pills and outlined buttons.
// No light string ("remove the lights at the top").
const BURST_ICON = `<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="#E9C27A" stroke-width="1.6" stroke-linecap="round"><path d="M12 2v5M12 17v5M2 12h5M17 12h5M4.9 4.9l3.5 3.5M15.6 15.6l3.5 3.5M4.9 19.1l3.5-3.5M15.6 8.4l3.5-3.5"/></svg>`;
const RESALE = "Wayfind is a guide, not the ticket seller. Some partners resell tickets, and resale prices can be higher than face value.";
const PAGE_CSS = STATEWIDE_HOLIDAY_HEADER_CSS + HOLIDAY_TOP_PICKS_CSS + NYE_DOODLE_CSS + `
[data-nye-hub]{--wf-holiday-action-bg:linear-gradient(180deg,#FFE9B8,#E9C27A);--wf-holiday-action-text:#141A3A;--nye-night:#070B22;--nye-surface:#0F1740;--nye-deep:#0A1030;--line:#D9AE5F8C;background:${NYE_BG_GRADIENT};counter-reset:nye-rank}
[data-nye-hub] .nye-fireworks{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:.7}
[data-nye-hub] .nye-year-wrap{display:flex;justify-content:center;margin:2px 0 4px;pointer-events:none}
[data-nye-hub] .nye-year{display:block;width:min(64vw,330px);height:auto;filter:drop-shadow(0 0 10px rgba(233,194,122,.28))}
[data-nye-hub] .xm-ask{border-color:#E9C27A;box-shadow:0 6px 18px rgba(233,194,122,.22)}
[data-nye-hub] .xm-resale{display:flex;align-items:flex-start;gap:9px;margin:8px 0 4px;padding:9px 12px;border:1px solid var(--line);border-radius:12px;background:rgba(8,13,40,.78);font-size:15px;line-height:1.45;color:var(--cream)}
[data-nye-hub] .xm-resale-i{flex:none;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;margin-top:1px;border-radius:50%;background:#E9C27A;color:#0A1030;font:700 13px/1 Georgia,serif}
[data-nye-hub] .xm-hero h1{text-shadow:0 2px 12px rgba(2,4,18,.9)}
[data-nye-hub] .xm-picks-label{color:#FFE6B1}
[data-nye-hub] .xm-pick{border:1.5px solid #D9AE5F;background:linear-gradient(165deg,#111C4A,#080E2C);box-shadow:inset 0 0 0 1px rgba(255,230,170,.08),0 8px 22px rgba(1,3,14,.6)}
[data-nye-hub] .xm-pick-photo{background:#0A1030;border-bottom-color:#D9AE5F}
[data-nye-hub] .xm-pick-ph{background:linear-gradient(180deg,#16225A,#0A1030);color:#E8E2F2}
[data-nye-hub] .xm-pick-meta{color:#D8DCF0}
[data-nye-hub] .xm-pick-from-lbl,[data-nye-hub] .xm-pick-via{color:#C9CDE4}
[data-nye-hub] .xm-pick-amt{text-shadow:0 1px 2px rgba(2,4,18,.7)}
[data-nye-hub] .xm-pick-buy{background:linear-gradient(180deg,#FFE9B8,#E9C27A);color:#141A3A;border-color:#E9C27A}
[data-nye-hub] .xm-goto{position:relative;z-index:2}
main[data-nye-hub] .xm-card{flex-direction:row;counter-increment:nye-rank;border:1.5px solid #D9AE5F;border-radius:22px;background:${christmasSvgUrl(NYE_FIREWORKS_TILE_SVG.replace('<svg ', '<svg opacity=".32" '))} right -40px top -30px/420px no-repeat,radial-gradient(ellipse at 100% 0%,rgba(40,58,128,.35),transparent 70%),linear-gradient(160deg,#101B48,#070C26);box-shadow:inset 0 0 0 1px rgba(255,230,170,.07),0 12px 28px rgba(1,3,14,.65),0 0 16px rgba(217,174,95,.12)}
main[data-nye-hub] .xm-photo{flex:0 0 31%;width:31%;aspect-ratio:auto;min-height:230px;border-bottom:0;border-right:1.5px solid #D9AE5F;background:#0A1030}
main[data-nye-hub] .xm-photo::before{content:counter(nye-rank);position:absolute;z-index:3;top:10px;left:10px;display:grid;place-items:center;min-width:36px;height:36px;padding:0 9px;border:1.5px solid #D9AE5F;border-radius:11px;background:rgba(8,13,40,.88);color:#FFF6E8;font-size:17px;font-weight:600;line-height:1}
main[data-nye-hub] .xm-photo-context{top:auto;bottom:24px;left:8px}
main[data-nye-hub] .xm-ph,main[data-nye-hub] .xm-tile{background:radial-gradient(ellipse at 50% 30%,rgba(60,80,170,.35),transparent 65%),linear-gradient(150deg,#16225A,#0A1030);color:#E9C27A}
main[data-nye-hub] .xm-body{gap:8px;padding:14px 14px 14px 16px}
main[data-nye-hub] .xm-chip-row{gap:7px}
main[data-nye-hub] .xm-chip{display:inline-flex;align-items:center;gap:6px;padding:5px 12px 5px 10px;border:1.5px solid #D9AE5F;background:rgba(8,13,40,.6);color:#F6DEA6;font-size:11.5px;font-weight:700;letter-spacing:.06em;text-transform:uppercase}
main[data-nye-hub] .xm-chip::before{content:"";width:14px;height:14px;flex:none;background:${christmasSvgUrl(BURST_ICON)} center/contain no-repeat}
main[data-nye-hub] .xm-temporal{display:inline-flex;align-items:center;gap:6px;padding:5px 12px 5px 10px;border:1.5px solid #D9AE5F;background:rgba(8,13,40,.6);color:#F6DEA6;font-size:11.5px;font-weight:800;letter-spacing:.04em;text-transform:uppercase}
main[data-nye-hub] .xm-temporal[data-urgency]{background:linear-gradient(180deg,#FFE9B8,#E9C27A);border-color:#E9C27A;color:#141A3A}
main[data-nye-hub] .xm-card :is(h2,h3){font-size:19px;line-height:1.22;letter-spacing:-.01em;color:#FFFFFF;text-shadow:0 1px 3px rgba(2,4,18,.8)}
main[data-nye-hub] .xm-line{color:#E3E6F5;font-size:13.5px;text-shadow:none}
main[data-nye-hub] .xm-line svg{color:#E9C27A}
main[data-nye-hub] .xm-line:has(.xm-when){align-self:flex-start;max-width:100%;padding:6px 12px;border:1.5px solid #D9AE5F;border-radius:999px;background:rgba(8,13,40,.6);color:#FFF6E8;font-weight:700}
main[data-nye-hub] .xm-bottom{gap:8px;padding-top:10px}
main[data-nye-hub] .xm-buy{border:1.5px solid #E9C27A;border-radius:14px;background:linear-gradient(180deg,#FFEBB8,#E9C27A);color:#141A3A;box-shadow:0 4px 16px rgba(233,194,122,.25)}
main[data-nye-hub] .xm-buybox{border:1.5px solid #E9C27A;border-radius:14px;background:linear-gradient(180deg,#FFEBB8,#E9C27A)}
main[data-nye-hub] .xm-buybox>.xm-buy{border:0;background:none;box-shadow:none}
main[data-nye-hub] .xm-price,main[data-nye-hub] .xm-note,main[data-nye-hub] .xm-from,main[data-nye-hub] .xm-via{color:#C9CDE4;text-shadow:none}
main[data-nye-hub] .xm-amt{color:#FFF6E8;text-shadow:none}
main[data-nye-hub] .xm-actions{gap:8px}
main[data-nye-hub] .xm-actions>button{min-height:46px;border:1.5px solid #D9AE5F;border-radius:14px;background:rgba(8,13,40,.72);color:#FFF6E8;font-size:13px;font-weight:700}
main[data-nye-hub] .xm-actions>button svg{color:#E9C27A;width:16px;height:16px}
main[data-nye-hub] .xm-actions>button[aria-pressed="true"]{background:linear-gradient(180deg,#FFEBB8,#E9C27A);color:#141A3A;border-color:#E9C27A}
main[data-nye-hub] .xm-actions>button[aria-pressed="true"] svg{color:#141A3A}
@media(max-width:600px){main[data-nye-hub] .xm-photo{flex-basis:32%;width:32%;min-height:250px}main[data-nye-hub] .xm-body{padding:12px 11px 12px 12px}main[data-nye-hub] .xm-card :is(h2,h3){font-size:17px}main[data-nye-hub] .xm-actions{grid-template-columns:repeat(auto-fit,minmax(88px,1fr))}}
`;

// The same top bar as the Christmas page (StatewideHolidayHeader), with the
// everyday Wayfind mark.
function NewYearsHeader() {
  return (
    <div className="wf-topbar xm-topbar">
      <div className="xm-topin">
        <div className="wf-topbar-row">
          <a className="wf-wordmark" href="/" aria-label="Wayfind home"><span className="wf-wordmark-text" aria-hidden="true" /></a>
          <a className="xm-goto" href="/">Go to Wayfind<span aria-hidden="true">→</span></a>
        </div>
      </div>
    </div>
  );
}

// The Christmas page's "Top picks with tickets" row: photo, name, when and
// where, the price beside one button, the seller under it. Only listings with
// a real photo (no blank tiles), partner tickets first in the editors' order.
function FeaturedTickets({ rows }) {
  return <TopPicks picks={rows} surface={NYE_SURFACE} labelId="nye-ticket-heading" fallbackText="New Year's Eve" max={8} />;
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
  // The editors' ticket order first, then any other partner ticket listing
  // with a real photo, so the row stays full while photos are added.
  const featuredIds = new Set(featured.map((row) => row.id));
  const picks = [...featured, ...rows.filter((row) => !featuredIds.has(row.id) && row.cta?.kind === "affiliate" && !row.isFree && row.photos[0])];
  const rails = nyeThemedRails(model.all);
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
      <style dangerouslySetInnerHTML={styleHtml(PAGE_CSS)} />
      <TicketCardStyles />
      {rails.length ? <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} /> : null}
      {itemList.numberOfItems ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} /> : null}
      <CommerceClickBeacon surface={NYE_SURFACE} />
      <FieldVitals />
      <div className="nye-doodles" aria-hidden="true" />
      <div className="nye-sparkles" aria-hidden="true" />
      <NewYearsFireworks />
      <div className={theme.sky} aria-hidden="true">
        <span className={theme.sparkles} />
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className={theme.burst} />)}
      </div>
      <div className={theme.content}>
        <NewYearsHeader />
        <div className="xm-main">
          <div className="nye-year-wrap" dangerouslySetInnerHTML={{ __html: nyeYearEmblemSvg(year + 1) }} />
          <StatewideHolidayIntro title={<>New Year&rsquo;s Eve in Florida {year}</>} titleId="nye-title" id="nye-hero"
            summary="Fireworks, early family countdowns and parties across Florida on December 31. Online ticket picks come first."
            notice={<p className="xm-resale" data-resale-note=""><span className="xm-resale-i" aria-hidden="true">i</span><span>{RESALE}</span></p>}
            actions={<>
              {santaHosts ? <NewYearsAskSanta className="xm-ask" /> : null}
              <div className="xm-share"><ShareButton url={pageShareUrl("/new-years-in-florida")} title={title} text={description} tone="dark" label="Share" event="page_share" meta={{ surface: NYE_SURFACE }} /></div>
            </>}>
            <FeaturedTickets rows={picks} />
          </StatewideHolidayIntro>
        </div>
        <div className={styles.frame}>
          {model.degraded ? <div className={styles.browseIntro}><p role="status">Some local listings are temporarily unavailable.</p></div> : null}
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
