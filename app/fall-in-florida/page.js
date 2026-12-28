import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import ShareButton from "../components/ShareButton";
import HolidayPage, { HolidayLinks } from "../components/HolidayPage";
import NewsletterSignup from "../components/NewsletterSignup";
import SeasonalSearchHub, { seasonalSearchMetadata } from "../components/SeasonalSearchHub";
import { FALL_COPY, FALL_HUB_PATH, FALL_SURFACE, fallHoliday } from "../../lib/fallHoliday.js";

// 2026-12-24 (owner): every holiday page is the Christmas page with its own
// theme and picks (app/components/HolidayPage.js). Off season the page leads
// with outings that can be booked today; last season's dates say they ended.
// Per request from the hourly cached list, like the other holiday hubs.
export const dynamic = "force-dynamic";
const seasonal = seasonalSearchMetadata("fall-in-florida");
export const metadata = { ...seasonal, alternates: { canonical: SITE_URL + FALL_HUB_PATH } };

export default async function Page() {
  const fall = await fallHoliday();
  return (
    <HolidayPage theme="fall" path={FALL_HUB_PATH} surface={FALL_SURFACE}
      title="Fall in Florida: Pumpkin Patches, Festivals and Farm Days"
      summary={fall.dated
        ? `${fall.dated} fall ${fall.dated === 1 ? "event" : "events"} with confirmed ${fall.season.year} dates, plus springs, boats and wildlife you can book any day.`
        : `Springs, boats and wildlife you can book now, and the farms and festivals Florida goes to every fall. Fall ${fall.season.year} dates appear here once organizers post them.`}
      share={<ShareButton url={pageShareUrl("/fall-in-florida")} title={seasonal.title} text={seasonal.description} tone="dark" label="Share" event="page_share" meta={{ surface: FALL_SURFACE }} />}
      picks={fall.picks} picksFallback="Fall in Florida"
      group={{ title: "Going with friends? Let the group pick.", sub: "Pick a few fall plans, send one link to your group text, and everyone votes on the place and the day. Friends vote without an account." }}
      browse={{ rows: fall.rows, types: fall.types, tabs: fall.tabs, areas: fall.areas, copy: FALL_COPY, hashPrefixes: ["fall-"] }}
    >
      <HolidayLinks id="fall-now" title="More ways to plan" links={[
        { href: "/plan-my-day", label: "Plan my day" },
        { href: "/florida-events", label: "Every upcoming Florida event" },
        { href: "/halloween-in-florida", label: "Halloween and ghost tours" },
        { href: "/guides", label: "Florida guides" },
      ]} />
      <NewsletterSignup source="fall" theme="holiday" back={FALL_HUB_PATH} heading="Never miss a fall weekend" style={{ padding: 0, margin: "26px 0 24px", maxWidth: "none" }} />
      <SeasonalSearchHub slug="fall-in-florida" seoOnly className="wf-hp-block" />
    </HolidayPage>
  );
}
