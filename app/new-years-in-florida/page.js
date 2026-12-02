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
import { NYE_BG_GRADIENT, NYE_BULB_COLORS, NYE_BULB_COUNT, nyeDoodleCss, NYE_LIGHTS_CSS, NYE_WIRE_PATH } from "../../lib/newYearsBackdrop";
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
// Share), with its own light string. The backdrop is a black night sky with
// real fireworks going off behind everything and gold line drawings of a
// popping champagne bottle, clinking flutes and the new year's number, the
// way the Christmas page has its presents and trees (owner 2026-12-02: "i need
// the background to be black and have fireworks ... champagne ... 2027").
const RESALE = "Wayfind is a guide, not the ticket seller. Some partners resell tickets, and resale prices can be higher than face value.";
const PAGE_CSS = STATEWIDE_HOLIDAY_HEADER_CSS + HOLIDAY_TOP_PICKS_CSS + NYE_LIGHTS_CSS + `
[data-nye-hub]{--wf-holiday-action-bg:linear-gradient(180deg,#FFE9B8,#F0CA83);--wf-holiday-action-text:#1F1721;--nye-night:#050506;--nye-surface:#141317;--nye-deep:#0C0B0E;background:${NYE_BG_GRADIENT}}
[data-nye-hub] .nye-fireworks{position:fixed;inset:0;width:100%;height:100%;z-index:0;pointer-events:none;opacity:.92}
[data-nye-hub] .xm-hero{position:relative;isolation:isolate}
[data-nye-hub] .xm-hero::before{position:absolute;z-index:-1;right:-6px;top:-30px;font:italic 700 clamp(96px,24vw,210px)/1 Georgia,'Times New Roman',serif;letter-spacing:-.02em;background:linear-gradient(180deg,#FFF1CF 0%,#F0CA83 45%,#9C7330 100%);-webkit-background-clip:text;background-clip:text;color:transparent;opacity:.2;pointer-events:none}
[data-nye-hub] .xm-ask{border-color:#F0CA83;box-shadow:0 6px 18px rgba(240,202,131,.22)}
[data-nye-hub] .xm-resale{display:flex;align-items:flex-start;gap:9px;margin:8px 0 4px;padding:9px 12px;border:1px solid var(--line);border-radius:12px;background:rgba(10,9,12,.72);font-size:15px;line-height:1.45;color:var(--cream)}
[data-nye-hub] .xm-resale-i{flex:none;display:inline-flex;align-items:center;justify-content:center;width:20px;height:20px;margin-top:1px;border-radius:50%;background:#F0CA83;color:#141217;font:700 13px/1 Georgia,serif}
[data-nye-hub] .xm-hero h1{text-shadow:0 2px 12px rgba(0,0,0,.85)}
[data-nye-hub] .xm-picks-label{color:#FFE6B1}
[data-nye-hub] .xm-pick{border-color:rgba(240,202,131,.85);background:#15131A;box-shadow:0 8px 22px rgba(0,0,0,.6)}
[data-nye-hub] .xm-pick-photo{background:#0E0D11}
[data-nye-hub] .xm-pick-ph{background:linear-gradient(180deg,#24202C,#0E0D11);color:#E8E2F2}
[data-nye-hub] .xm-pick-meta{color:#DCD6EA}
[data-nye-hub] .xm-pick-from-lbl,[data-nye-hub] .xm-pick-via{color:#CFC7DE}
[data-nye-hub] .xm-pick-amt{text-shadow:0 1px 2px rgba(0,0,0,.7)}
[data-nye-hub] .xm-pick-buy{background:linear-gradient(180deg,#FFE9B8,#F0CA83);color:#1F1721;border-color:#F0CA83}
[data-nye-hub] .xm-goto{position:relative;z-index:2}
`;

function NewYearsLights() {
  return (
    <div className="nye-lights" aria-hidden="true">
      <svg className="nye-wire" viewBox="0 0 1200 34" preserveAspectRatio="none">
        <path d={NYE_WIRE_PATH} fill="none" stroke="#7A5E26" strokeWidth="2.4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
        <path d={NYE_WIRE_PATH} fill="none" stroke="#F0CA83" strokeWidth="1" strokeDasharray="3 4" strokeLinecap="round" vectorEffect="non-scaling-stroke" />
      </svg>
      {Array.from({ length: NYE_BULB_COUNT }, (_, i) => {
        const [bc, bd, glow, glow2] = NYE_BULB_COLORS[i % NYE_BULB_COLORS.length];
        return <span key={i} className="nye-bulb" style={{
          left: (((i + 0.5) / NYE_BULB_COUNT) * 100).toFixed(2) + "%",
          "--bc": bc, "--bd": bd, "--bg-glow": glow, "--bg-glow2": glow2,
          "--d": "-" + ((i * 1.3) % 3.2).toFixed(1) + "s",
        }} />;
      })}
    </div>
  );
}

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
      <style dangerouslySetInnerHTML={styleHtml(nyeDoodleCss(year + 1) + `\n#nye-hero::before{content:"${year + 1}"}`)} />
      <div className="nye-doodles" aria-hidden="true" />
      <div className="nye-sparkles" aria-hidden="true" />
      <NewYearsFireworks />
      <div className={theme.sky} aria-hidden="true">
        <span className={theme.sparkles} />
        {[0, 1, 2, 3, 4].map((i) => <span key={i} className={theme.burst} />)}
      </div>
      <div className={theme.content}>
        <NewYearsLights />
        <NewYearsHeader />
        <div className="xm-main">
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
