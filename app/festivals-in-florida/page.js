import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import ShareButton from "../components/ShareButton";
import { festivalsPageModel } from "../../lib/festivalsData";
import {
  FESTIVALS_PATH, FESTIVALS_SURFACE, FESTIVAL_TYPES, festivalsDescription, festivalsFaq, festivalsFaqSchema, festivalsMonthRows,
  FESTIVALS_STAY_SURFACE, festivalsQuickSummary, festivalsSearchTitle, festivalsStays, festivalsTitle, festivalsTypeRows,
} from "../../lib/festivals";
import { FESTIVALS_COPY, festivalsHoliday } from "../../lib/festivalsHoliday.js";
import { nyeItemListSchema as seasonItemListSchema } from "../../lib/newYearsEve";
import HolidayPage, { HolidayFaq, HolidayLinks, HolidaySchema, HolidayTable } from "../components/HolidayPage";
import StayCityPicks from "../components/StayCityPicks.js";
import { homesSurfaceFor } from "../../lib/stayNearby.js";
import NewsletterSignup from "../components/NewsletterSignup";

// 2026-12-31 (owner, after the Reel on six big 2027 events: "perhaps having its own
// page like Valentine's, New Year's Eve"): every dated Florida festival, fair and big
// event weekend in the next twelve months, on the shared holiday page
// (app/components/HolidayPage.js), so it has the Christmas menu, filters, map, chat
// and Group Vote. Rules: lib/festivals.js. Read per request from the hourly cached
// list: a build-time read is a deliberate skip and must never be served.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + FESTIVALS_PATH;

export async function generateMetadata() {
  const model = await festivalsPageModel();
  const title = festivalsTitle(model.year);
  const description = festivalsDescription(model);
  const og = SITE_URL + "/api/og?t=" + encodeURIComponent(title);
  return {
    title: festivalsSearchTitle(model.year),
    description,
    alternates: { canonical: URL_ },
    // A thin list is not offered to search engines.
    robots: model.indexable ? { index: true, follow: true, googleBot: { "max-image-preview": "large" } } : { index: false, follow: true },
    openGraph: { title, description, url: URL_, type: "website", siteName: "Wayfind", images: [{ url: og, width: 1200, height: 630, alt: title }] },
    twitter: { card: "summary_large_image", title, description, images: [og] },
  };
}

export default async function Page() {
  const model = await festivalsPageModel();
  const holiday = await festivalsHoliday(model);
  const y = model.year;
  const title = festivalsTitle(y);
  const faq = festivalsFaq(model);
  const berries = festivalsTypeRows(model, "strawberry");
  const live = new Set(holiday.types.map((t) => t.id));
  const breadcrumbs = {
    "@context": "https://schema.org",
    "@type": "BreadcrumbList",
    itemListElement: [
      { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
      { "@type": "ListItem", position: 2, name: `Festivals in Florida ${y}`, item: URL_ },
    ],
  };
  const itemList = seasonItemListSchema(model.ordered.slice(0, 60), { siteUrl: SITE_URL, name: `Festivals in Florida ${y}`, url: URL_ });
  return <>
    <HolidaySchema data={[breadcrumbs, ...(faq.length ? [festivalsFaqSchema(faq)] : []), ...(itemList.numberOfItems ? [itemList] : [])]} />
    <HolidayPage theme="festivals" path={FESTIVALS_PATH} surface={FESTIVALS_SURFACE} data-festivals-hub=""
      title={`Festivals in Florida ${y}: Music, Food, Fairs and Parades`}
      summary={`Pirates in Tampa, strawberries in Plant City, rock in Daytona Beach. ${model.all.length} Florida festivals, fairs and big event weekends, with dates checked against the organizers.`}
      share={<ShareButton url={pageShareUrl("/festivals-in-florida")} title={title} text={festivalsDescription(model)} tone="dark" label="Share" event="page_share" meta={{ surface: FESTIVALS_SURFACE }} />}
      picks={holiday.picks} picksFallback="Festival"
      group={{ title: "Going with friends? Let the group pick.", sub: "Pick a few festivals, send one link to your group text, and everyone votes on the place and the day. Friends vote without an account." }}
      browse={{ rows: holiday.rows, types: holiday.types, tabs: holiday.tabs, areas: holiday.areas, copy: FESTIVALS_COPY, hashPrefixes: ["fest-"] }}
    >
      <HolidayLinks id="fest-kinds" title="Florida festivals by kind" data-festival-kinds="" links={FESTIVAL_TYPES.filter((t) => live.has(t.id)).map((t) => ({ href: `${FESTIVALS_PATH}?type=${t.id}#browse`, label: t.label }))} />
      <HolidayTable id="fest-months" title={`Florida festivals ${y} by month`} summary={festivalsQuickSummary(model)} caption="Florida festivals by month"
        head={["Month", "Festivals", "Free", "One to know"]} rows={festivalsMonthRows(model)} />
      <StayCityPicks picks={festivalsStays(model)} surface={FESTIVALS_STAY_SURFACE} homesSurface={homesSurfaceFor(FESTIVALS_STAY_SURFACE)}
        title="Where to stay on the big weekends" sub="Hotels and whole homes near the weekends people travel for, side by side." nights="First festival night" />
      {berries.length >= 3 ? <HolidayTable id="fest-strawberry" title={`Strawberry festivals in Florida ${y}`} caption="Strawberry festivals in Florida" head={["Festival", "Dates", "Town"]} rows={berries} /> : null}
      <NewsletterSignup source="festivals" theme="holiday" back={FESTIVALS_PATH} heading="Never miss a Florida festival" style={{ padding: 0, margin: "26px 0 24px", maxWidth: "none" }} />
      <HolidayFaq id="fest-faq" title="Florida festivals: common questions" faq={faq} />
      <HolidayLinks id="fest-more" title="More ways to plan" links={[
        { href: "/guides/tampa-gasparilla-parades-2027", label: "Gasparilla 2027 Tampa parade guide" },
        { href: "/florida/weekend/florida-state-fair-tampa", label: "Florida State Fair weekend in Tampa" },
        { href: "/florida/weekend/florida-strawberry-festival", label: "Florida Strawberry Festival weekend in Plant City" },
        { href: "/florida/this-weekend", label: "This weekend in Florida" },
        { href: "/valentines-day-in-florida", label: "Valentine's Day 2027 in Florida" },
        { href: "/spring-break-in-florida", label: "Spring break 2027 in Florida" },
        { href: "/florida-events", label: "Every upcoming Florida event" },
      ]} />
    </HolidayPage>
  </>;
}
