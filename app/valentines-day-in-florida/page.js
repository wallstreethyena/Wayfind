import { SITE_URL } from "../../lib/site";
import HolidayPage, { HolidayFaq, HolidayLinks, HolidaySchema, HolidayTable } from "../components/HolidayPage";
import StayCityPicks from "../components/StayCityPicks.js";
import AirportRides from "../components/AirportRides";
import NewsletterSignup from "../components/NewsletterSignup";
import SeasonalSearchHub from "../components/SeasonalSearchHub";
import { cityStayPicks, VALENTINES_STAY_WHY } from "../../lib/stayCities.js";
import { homesSurfaceFor, stayNightLabel } from "../../lib/stayNearby.js";
import { MAIN_AIRPORT_CODES, airportByCode } from "../../lib/airports.js";
import { pageShareUrl } from "../../lib/pageShareUrl";
import ShareButton from "../components/ShareButton";
import { valentinesPageModel } from "../../lib/valentinesData";
import { VALENTINES_COPY, valentinesHoliday } from "../../lib/valentinesHoliday.js";
import {
  VALENTINES_DAY, VALENTINES_HUB_PATH, VALENTINES_STAY_NIGHT, VALENTINES_STAY_SURFACE, VALENTINES_SURFACE, valentinesFaq, valentinesFaqSchema, valentinesSearchTitle,
  valentinesQuickSummary, valentinesQuickTableRows,
} from "../../lib/valentines";
import { nyeItemListSchema as seasonItemListSchema } from "../../lib/newYearsEve";

// 2026-11-27 (owner: "a Valentine's in Florida page ... so that we can sell
// the events"; "I want him to rank in the top"). 2026-12-24 (owner): "completely
// different also from the christmas look ... christmas page is the default
// standard", so the hub is the shared holiday page (app/components/HolidayPage.js)
// with a Valentine's theme. The answers Google reads (quick summary, area table,
// FAQ, area pages) sit under the listings. Per request from the hourly cached
// lists: a build-time read is a deliberate skip and must never be served.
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
  const holiday = await valentinesHoliday(model, model.curatedRows);
  const faq = valentinesFaq(model);
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: "Valentine's Day in Florida 2027", item: URL_ },
    ],
  };
  const itemList = seasonItemListSchema(model.events, { siteUrl: SITE_URL, name: "Valentine's weekend 2027 events in Florida", url: URL_ });
  // Valentine's Saturday night is filled in, like the area pages (valentinesStay).
  const stays = cityStayPicks({ surface: VALENTINES_STAY_SURFACE, start: VALENTINES_STAY_NIGHT, why: VALENTINES_STAY_WHY, today: model.today });
  const stayNights = stays[0] && stays[0].hotels.dates ? stayNightLabel(stays[0].hotels.dates) : "";
  return <>
    <HolidaySchema data={[breadcrumbs, valentinesFaqSchema(faq), ...(itemList.numberOfItems ? [itemList] : [])]} />
    <HolidayPage theme="valentines" path={VALENTINES_HUB_PATH} surface={VALENTINES_SURFACE} data-valentines-hub=""
      title={<>Valentine&rsquo;s Day in Florida 2027: Events, Dinners and Date Ideas</>}
      summary={`Sunset cruises, candlelit concerts, romantic dinners and Valentine's weekend events across Florida, February 12 to 15, 2027. Valentine's Day is a Sunday.`}
      share={<ShareButton url={pageShareUrl("/valentines-day-in-florida")} title={title} text={description} tone="dark" label="Share" event="page_share" meta={{ surface: VALENTINES_SURFACE }} />}
      ask={{ startDate: VALENTINES_DAY }} picks={holiday.picks} picksFallback="Valentine's date"
      group={{ title: "Planning it together? Vote on the date.", sub: "Pick a few Valentine's ideas, send one link, and vote on the place and the night. It works for two or for a double date, and nobody needs an account." }}
      browse={{ rows: holiday.rows, types: holiday.types, tabs: holiday.tabs, areas: holiday.areas, copy: VALENTINES_COPY, hashPrefixes: ["vday-"] }}
    >
      <StayCityPicks picks={stays} surface={VALENTINES_STAY_SURFACE} homesSurface={homesSurfaceFor(VALENTINES_STAY_SURFACE)} cssLoaded
        title="Where to stay for Valentine&rsquo;s weekend" sub="Presidents Day makes it a long weekend. Pick a base and book a hotel or a whole home." nights={stayNights} />
      <HolidayLinks id="vday-areas" title={<>Valentine&rsquo;s Day by area</>} data-vday-area-nav="" links={[
        { href: "/plan-my-day", label: "Plan my day" },
        ...model.regions.filter((r) => r.hasPage).map((r) => ({ href: r.path, label: r.label })),
      ]} />
      <HolidayTable id="vday-quick-table" title={<>Valentine&rsquo;s Day 2027 in Florida by area</>} summary={valentinesQuickSummary(model)}
        caption="Florida regions for Valentine's Day 2027" head={["Florida area", "Bookable tours", "Weekend events", "Starting price", "Best for"]}
        rows={valentinesQuickTableRows(model).map((r) => ({ id: r.id, label: r.label, href: r.href, cells: [r.experiences, r.events, r.startingPrice, r.bestFor] }))} />
      <AirportRides airports={MAIN_AIRPORT_CODES.map(airportByCode)} surface="valentines_airports" kicker="Flying in for Valentine's?" title="Rent a car or book your airport ride" style={{ margin: "26px 0" }} />
      <NewsletterSignup source="valentines" theme="holiday" back={VALENTINES_HUB_PATH} heading="Never miss a holiday weekend" style={{ padding: 0, margin: "0 0 24px", maxWidth: "none" }} />
      <HolidayFaq id="vday-faq" title={<>Valentine&rsquo;s Day in Florida: common questions</>} faq={faq} />
      <HolidayLinks id="vday-more" title="More ways to plan" links={[
        { href: "/festivals-in-florida", label: "Festivals in Florida 2027" },
        { href: "/spring-break-in-florida", label: "Spring break 2027 in Florida" },
        { href: "/florida/weekend/florida-state-fair-tampa", label: "Florida State Fair weekend in Tampa" },
        { href: "/florida/weekend/daytona-500", label: "Daytona 500 weekend plan" },
        { href: "/guides/sarasota-bradenton-spring-training", label: "Sarasota and Bradenton spring training 2027" },
        { href: "/compare/tampa-vs-st-petersburg", label: "Tampa vs St. Petersburg" },
        { href: "/compare/sarasota-vs-st-petersburg", label: "Sarasota vs St. Petersburg" },
        { href: "/compare/siesta-key-vs-anna-maria-island", label: "Siesta Key vs Anna Maria Island" },
        { href: "/compare/miami-beach-vs-fort-lauderdale-beach", label: "Miami Beach vs Fort Lauderdale Beach" },
        { href: "/things-to-do/tampa", label: "Things to do in Tampa" },
        { href: "/things-to-do/sarasota", label: "Things to do in Sarasota" },
        { href: "/florida-events", label: "Every upcoming Florida event" },
      ]} />
      <SeasonalSearchHub slug="valentines-day-in-florida" seoOnly omitBreadcrumb className="wf-hp-block" />
    </HolidayPage>
  </>;
}
