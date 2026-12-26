import { notFound } from "next/navigation";
import { SITE_URL } from "../../../lib/site";
import HolidayPage, { HolidayFaq, HolidayLinks, HolidaySchema, HolidayTable } from "../../components/HolidayPage";
import SpringBreakSky from "../../components/SpringBreakSky";
import ShareButton from "../../components/ShareButton";
import NewsletterSignup from "../../components/NewsletterSignup";
import { springBreakPageModel } from "../../../lib/springBreakData";
import { SPRING_BREAK_COPY, springBreakHoliday } from "../../../lib/springBreakHoliday.js";
import {
  SPRING_BREAK_HUB_PATH, SPRING_BREAK_SURFACE, springBreakRegion, springBreakRegionPath, springBreakFaqSchema,
  springBreakRegionQuickSummary, springBreakRegionFaq, springBreakRegionCrossLinks,
} from "../../../lib/springBreak";
import { nyeItemListSchema as seasonItemListSchema } from "../../../lib/newYearsEve";
import { bestOfLinksForSpringRegion } from "../../../lib/bestOfAreas.js";

// /spring-break-in-florida/<region>: one area's spring break 2027 events, for
// searches like "spring break tampa 2027". Fewer than
// SPRING_BREAK_MIN_REGION_EVENTS real listings means no page (404) and no
// sitemap row. A failed read throws (500), never a wrong 404.
export const dynamic = "force-dynamic";

export function generateMetadata({ params }) {
  const region = springBreakRegion(params?.region);
  if (!region) return { title: "Spring Break in Florida | Wayfind", robots: { index: false } };
  const url = SITE_URL + springBreakRegionPath(region.id);
  const image = SITE_URL + "/api/og?t=" + encodeURIComponent(region.title);
  return {
    title: region.searchTitle,
    description: region.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
    openGraph: { title: region.title, description: region.description, url, type: "website", siteName: "Wayfind", images: [{ url: image, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: region.title, description: region.description, images: [image] },
  };
}

// A plain summary built only from the listings below.
function summary(region, cards) {
  const free = cards.filter((c) => c.price === "Free").length;
  const first = cards[0], last = cards[cards.length - 1];
  let text = `Spring break 2027 runs through March and into Easter week (Easter Sunday is March 28). Wayfind has ${cards.length} events in ${region.place} between Mar 1 and Apr 11`;
  text += free ? `, ${free} of them free.` : ".";
  if (first && last && first !== last) text += ` They run from ${first.name} (${first.when}) to ${last.name} (${last.when}).`;
  return text;
}

export default async function Page({ params }) {
  const region = springBreakRegion(params?.region);
  if (!region) notFound();
  const model = await springBreakPageModel({ includeCuratedRows: true });
  const view = model.regions.find((r) => r.id === region.id);
  if (!view || !view.hasPage) notFound();
  const shareUrl = SITE_URL + view.path;
  const holiday = await springBreakHoliday(model, model.curatedRows, { regionId: region.id });
  const itemList = seasonItemListSchema(view.cards, { siteUrl: SITE_URL, name: region.title, url: shareUrl });
  const breadcrumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Spring Break in Florida", item: SITE_URL + SPRING_BREAK_HUB_PATH },
    { "@type": "ListItem", position: 3, name: "Spring Break in " + region.label, item: shareUrl },
  ] };
  const faq = springBreakRegionFaq(region, view);
  return <>
    <HolidaySchema data={[itemList, breadcrumbs, springBreakFaqSchema(faq)]} />
    <HolidayPage decoration={<SpringBreakSky />} theme="spring-break" path={view.path} surface={SPRING_BREAK_SURFACE} data-spring-break-region={region.id}
      title={`Spring Break in ${region.label} 2027: Events and Things to Do`} summary={summary(region, view.cards)}
      share={<ShareButton url={shareUrl} title={region.title} text={region.description} tone="dark" label="Share" event="page_share" meta={{ surface: "spring_break_region", region: region.id }} />}
      picks={holiday.rows.filter((row) => row.cta?.kind === "affiliate" && row.photos[0] && !/hotels-nearby/.test(row.cta.href))} picksFallback="Spring break"
      group={{ title: "Going with friends? Let the group pick.", sub: "Pick a few spots, send one link to your group text, and everyone votes on the place and the day. Friends vote without an account." }}
      browse={{ rows: holiday.rows, types: holiday.types, tabs: holiday.tabs, areas: holiday.areas, copy: SPRING_BREAK_COPY, hashPrefixes: ["sb-"] }}
    >
      <HolidayLinks id="sb-areas" title="Spring break 2027 by area" links={[
        { href: SPRING_BREAK_HUB_PATH, label: "All of Florida" },
        ...model.regions.filter((r) => r.hasPage && r.id !== region.id).map((r) => ({ href: r.path, label: r.label })),
      ]} />
      <NewsletterSignup source="spring-break" theme="holiday" back={view.path} heading="Never miss a spring break weekend" style={{ padding: 0, margin: "26px 0 24px", maxWidth: "none" }} />
      <HolidayTable id="sb-region-table" title={`Spring break 2027 in ${region.label}: quick schedule`} summary={springBreakRegionQuickSummary(region, view)}
        caption={`Spring break 2027 events in ${region.place}`} head={["Event", "Dates", "City / Venue", "Admission"]}
        rows={view.cards.slice(0, 8).map((c) => ({ id: c.key, label: c.name, href: c.detailHref, cells: [c.when, c.venue ? `${c.venue}, ${c.city}` : c.city, c.price || "Check event listing"] }))} />
      <HolidayFaq id="sb-faq" title={`Spring break in ${region.label}: common questions`} faq={faq} />
      <HolidayLinks id="sb-best-of" title={`Plan the rest of your ${region.label} trip`} links={bestOfLinksForSpringRegion(region.id)} />
      <HolidayLinks id="sb-more" title="More spring break ideas" links={[...springBreakRegionCrossLinks(region.id), { href: "/florida-events", label: "Every upcoming Florida event" }]} />
    </HolidayPage>
  </>;
}
