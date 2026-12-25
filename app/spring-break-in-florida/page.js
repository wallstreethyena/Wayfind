import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import ShareButton from "../components/ShareButton";
import { springBreakPageModel } from "../../lib/springBreakData";
import {
  SPRING_BREAK_HUB_PATH, SPRING_BREAK_SURFACE, springBreakSearchTitle,
  springBreakQuickSummary, springBreakQuickTableRows, springBreakFaq, springBreakFaqSchema,
} from "../../lib/springBreak";
import { SB_SECTIONS, SB_STAY_BASES, SB_STAY_SURFACE, springBreakSections, springBreakTopPicks } from "../../lib/springBreakCategories";
import { SPRING_BREAK_COPY, springBreakHoliday } from "../../lib/springBreakHoliday.js";
import { nyeItemListSchema as seasonItemListSchema } from "../../lib/newYearsEve";
import { cityStayPicks } from "../../lib/stayCities.js";
import { homesSurfaceFor } from "../../lib/stayNearby.js";
import { MAIN_AIRPORT_CODES, airportByCode } from "../../lib/airports.js";
import HolidayPage, { HolidayBlock, HolidayFaq, HolidayLinks, HolidaySchema, HolidayTable } from "../components/HolidayPage";
import SpringBreakSky from "../components/SpringBreakSky";
import StayCityPicks from "../components/StayCityPicks.js";
import AirportRides from "../components/AirportRides";
import NewsletterSignup from "../components/NewsletterSignup";

// 2026-11-25 (owner: "build the seasonal pages also"). 2026-12-16 (owner): the
// most iconic spring break categories, plus parties, festivals and parades, on
// a Florida sunset. 2026-12-24 (owner: "the menu in Christmas is different from
// the menu in spring break"): the hub is the shared holiday page
// (app/components/HolidayPage.js), so it has the Christmas menu, filters, map,
// chat and Group Vote. The categories are the Filters choices and a block under
// the list. Read per request from the hourly cached list: a build-time read is
// a deliberate skip and must never be served.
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

const sbAirports = () => [...MAIN_AIRPORT_CODES, "ECP", "SRQ", "RSW", "EYW"].map(airportByCode).filter(Boolean);

export default async function Page() {
  const model = await springBreakPageModel({ includeCuratedRows: true });
  const holiday = await springBreakHoliday(model, model.curatedRows);
  const picks = springBreakTopPicks(springBreakSections(model, { curatedRows: model.curatedRows, today: model.today }));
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
  const live = new Set(holiday.types.map((t) => t.id));
  return <>
    <HolidaySchema data={[breadcrumbs, springBreakFaqSchema(faq), ...(itemList.numberOfItems ? [itemList] : [])]} />
    <HolidayPage decoration={<SpringBreakSky />} theme="spring-break" path={SPRING_BREAK_HUB_PATH} surface={SPRING_BREAK_SURFACE} data-sb-hub="" data-spring-break-hub=""
      title="Spring Break in Florida 2027: Beaches, Parties and Events"
      summary="The beaches, parties, festivals and parades, theme parks and springs that make a Florida spring break, March 1 to April 11, 2027."
      share={<ShareButton url={pageShareUrl("/spring-break-in-florida")} title={title} text={description} tone="dark" label="Share" event="page_share" meta={{ surface: SPRING_BREAK_SURFACE }} />}
      picks={picks} picksFallback="Spring break"
      group={{ title: "Going with friends? Let the group pick.", sub: "Pick a few spring break spots, send one link to your group text, and everyone votes on the place and the day. Friends vote without an account." }}
      browse={{ rows: holiday.rows, types: holiday.types, tabs: holiday.tabs, areas: holiday.areas, copy: SPRING_BREAK_COPY, hashPrefixes: ["sb-"] }}
    >
      <StayCityPicks picks={cityStayPicks({ surface: SB_STAY_SURFACE, bases: SB_STAY_BASES, today: model.today })} surface={SB_STAY_SURFACE} homesSurface={homesSurfaceFor(SB_STAY_SURFACE)} cssLoaded
        title="Hotels and whole homes by beach town" sub="Options in each spring break base. Pick your dates on the next page." />
      <HolidayBlock id="sb-categories" title="Spring break by category" data-sb-categories="">
        {SB_SECTIONS.filter((s) => live.has(s.id)).map((s) => <div key={s.id}><h3><a href={`${SPRING_BREAK_HUB_PATH}?type=${s.id}#browse`}>{s.title}</a></h3><p>{s.line}</p></div>)}
      </HolidayBlock>
      <HolidayLinks id="sb-areas" title="Spring break 2027 by area" data-sb-area-nav="" links={[
        { href: "/plan-my-day", label: "Plan my day" },
        ...model.regions.filter((r) => r.hasPage).map((r) => ({ href: r.path, label: r.label })),
      ]} />
      <HolidayTable id="sb-quick-table" title="Every area at a glance" summary={springBreakQuickSummary(model)} caption="Florida regions for Spring Break 2027"
        head={["Area", "Events", "Free", "Best for"]}
        rows={springBreakQuickTableRows(model).map((r) => ({ id: r.id, label: r.label, href: r.href && !r.href.startsWith("#") ? r.href : null, cells: [r.events, r.free, r.bestFor] }))} />
      <AirportRides airports={sbAirports()} surface="spring_break_airports" kicker="Flying in for spring break?" title="Rent a car or book your airport ride" style={{ margin: "26px 0" }} />
      <NewsletterSignup source="spring-break" theme="holiday" back={SPRING_BREAK_HUB_PATH} heading="Never miss a spring break weekend" style={{ padding: 0, margin: "0 0 24px", maxWidth: "none" }} />
      <HolidayFaq id="sb-faq" title="Spring Break 2027 in Florida: common questions" faq={faq} />
      <HolidayLinks id="sb-more" title="More ways to plan" links={[
        { href: "/guides/sarasota-bradenton-spring-training", label: "Sarasota and Bradenton spring training 2027" },
        { href: "/guides/jupiter-west-palm-beach-spring-training", label: "Jupiter and West Palm Beach spring training 2027" },
        { href: "/florida/weekend/florida-strawberry-festival", label: "Florida Strawberry Festival weekend in Plant City" },
        { href: "/compare/siesta-key-vs-anna-maria-island", label: "Siesta Key vs Anna Maria Island" },
        { href: "/compare/clearwater-beach-vs-siesta-key", label: "Clearwater Beach vs Siesta Key" },
        { href: "/compare/miami-beach-vs-fort-lauderdale-beach", label: "Miami Beach vs Fort Lauderdale Beach" },
        { href: "/best-beaches/tampa", label: "Best beaches around Tampa Bay" },
        { href: "/best-beaches/manatee-sarasota", label: "Best beaches in Sarasota and Manatee" },
        { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
        { href: "/florida-events", label: "Every upcoming Florida event" },
      ]} />
    </HolidayPage>
  </>;
}
