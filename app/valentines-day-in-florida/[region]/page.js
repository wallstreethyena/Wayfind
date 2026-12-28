import { notFound } from "next/navigation";
import { SITE_URL } from "../../../lib/site";
import HolidayPage, { HolidayFaq, HolidayLinks, HolidaySchema, HolidayTable } from "../../components/HolidayPage";
import ShareButton from "../../components/ShareButton";
import NewsletterSignup from "../../components/NewsletterSignup";
import { ValentinesStayBox } from "../../components/ValentinesListings";
import { valentinesPageModel } from "../../../lib/valentinesData";
import { VALENTINES_COPY, valentinesHoliday } from "../../../lib/valentinesHoliday.js";
import {
  VALENTINES_DAY, VALENTINES_HUB_PATH, VALENTINES_SURFACE, valentinesRegion, valentinesRegionPath, valentinesFaqSchema,
  valentinesRegionQuickSummary, valentinesRegionFaq, valentinesRegionCrossLinks, valentinesStay,
} from "../../../lib/valentines";
import { nyeItemListSchema as seasonItemListSchema } from "../../../lib/newYearsEve";

// /valentines-day-in-florida/<region>: one area's Valentine's Day 2027 plans,
// for searches like "valentine's day tampa" or "things to do in orlando for
// valentine's day". Fewer than VALENTINES_MIN_REGION_ITEMS real listings means
// no page (404) and no sitemap row. A failed event read throws (500), never a
// wrong 404. Per request, like the hub.
export const dynamic = "force-dynamic";

export function generateMetadata({ params }) {
  const region = valentinesRegion(params?.region);
  if (!region) return { title: "Valentine's Day in Florida | Wayfind", robots: { index: false } };
  const url = SITE_URL + valentinesRegionPath(region.id);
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
function summary(region, view) {
  let text = `Valentine's Day 2027 is Sunday, February 14, with Presidents Day on Monday. In ${region.place}, Wayfind has`;
  const parts = [];
  if (view.experiences.length) parts.push(`${view.experiences.length} romantic experience${view.experiences.length === 1 ? "" : "s"} you can book`);
  if (view.events.length) parts.push(`${view.events.length} event${view.events.length === 1 ? "" : "s"} running Feb 12 to 15`);
  if (view.restaurants && view.restaurants.length) parts.push(`${view.restaurants.length} romantic restaurants for dinner`);
  text += " " + (parts.length > 1 ? parts.slice(0, -1).join(", ") + " and " + parts[parts.length - 1] : parts.join("")) + ".";
  const top = view.experiences[0];
  if (top) text += ` The highest rated is ${top.name} (${top.rating.toFixed(1)} stars on Viator).`;
  return text;
}

export default async function Page({ params }) {
  const region = valentinesRegion(params?.region);
  if (!region) notFound();
  const model = await valentinesPageModel();
  const view = model.regions.find((r) => r.id === region.id);
  if (!view || !view.hasPage) notFound();
  const shareUrl = SITE_URL + view.path;
  const holiday = await valentinesHoliday(model, model.curatedRows, { regionId: region.id });
  const itemList = seasonItemListSchema(view.events, { siteUrl: SITE_URL, name: region.title, url: shareUrl });
  const breadcrumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Valentine's Day in Florida", item: SITE_URL + VALENTINES_HUB_PATH },
    { "@type": "ListItem", position: 3, name: "Valentine's Day in " + region.label, item: shareUrl },
  ] };
  const faq = valentinesRegionFaq(region, view);
  return <>
    <HolidaySchema data={[breadcrumbs, valentinesFaqSchema(faq), ...(itemList.numberOfItems ? [itemList] : [])]} />
    <HolidayPage theme="valentines" path={view.path} surface={VALENTINES_SURFACE} data-valentines-region={region.id}
      title={<>Valentine&rsquo;s Day in {region.label} 2027: Date Ideas and Events</>} summary={summary(region, view)}
      share={<ShareButton url={shareUrl} title={region.title} text={region.description} tone="dark" label="Share" event="page_share" meta={{ surface: "valentines_region", region: region.id }} />}
      ask={{ startDate: VALENTINES_DAY }} picks={holiday.picks} picksFallback="Valentine's date"
      group={{ title: "Planning it together? Vote on the date.", sub: "Pick a few Valentine's ideas, send one link, and vote on the place and the night. Nobody needs an account." }}
      browse={{ rows: holiday.rows, types: holiday.types, tabs: holiday.tabs, areas: holiday.areas, copy: VALENTINES_COPY, hashPrefixes: ["vday-"] }}
    >
      <ValentinesStayBox stay={valentinesStay(region.id, model.today)} />
      <HolidayLinks id="vday-areas" title={<>Valentine&rsquo;s Day by area</>} links={[
        { href: VALENTINES_HUB_PATH, label: "All of Florida" },
        ...model.regions.filter((r) => r.hasPage && r.id !== region.id).map((r) => ({ href: r.path, label: r.label })),
      ]} />
      <NewsletterSignup source="valentines" theme="holiday" back={view.path} heading="Never miss a holiday weekend" style={{ padding: 0, margin: "26px 0 24px", maxWidth: "none" }} />
      <HolidayTable id="vday-region-table" title={<>Valentine&rsquo;s 2027 in {region.label}: quick facts</>} summary={valentinesRegionQuickSummary(region, view)}
        caption={`Quick facts for Valentine's Day 2027 in ${region.place}`} head={["Plan Option", "Area / Timing", "Cost / Status"]}
        rows={[
          ...view.experiences.slice(0, 4).map((x) => ({ id: x.key, label: x.name, cells: [x.place + (x.duration ? ` · ${x.duration}` : ""), `${x.price} (${x.rating.toFixed(1)}★ on Viator)`] })),
          ...view.events.slice(0, 4).map((e) => ({ id: e.key, label: e.name, href: e.detailHref, cells: [`${e.city} · ${e.when}`, e.price || "Check event listing"] })),
        ]} />
      <HolidayFaq id="vday-faq" title={<>Valentine&rsquo;s Day in {region.label}: common questions</>} faq={faq} />
      <HolidayLinks id="vday-more" title={<>More Valentine&rsquo;s ideas</>} links={[...valentinesRegionCrossLinks(region.id), ...view.dinner, { href: "/florida-events", label: "Every upcoming Florida event" }]} />
    </HolidayPage>
  </>;
}
