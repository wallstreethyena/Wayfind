import { notFound } from "next/navigation";
import { SITE_URL } from "../../../lib/site";
import SeasonalEditorialPage from "../../components/SeasonalEditorialPage";
import ShareButton from "../../components/ShareButton";
import CommerceClickBeacon from "../../components/CommerceClickBeacon";
import { ValentinesRegionBlock, ValentinesListingNote, ValentinesStayBox } from "../../components/ValentinesListings";
import RegionFaqBlock from "../RegionFaqBlock";
import { guideContextPhoto } from "../../../lib/guideContextPhotos.js";
import { valentinesPageModel } from "../../../lib/valentinesData";
import {
  VALENTINES_HUB_PATH, VALENTINES_SURFACE, valentinesRegion, valentinesRegionPath,
  valentinesRegionQuickSummary, valentinesRegionFaq, valentinesRegionCrossLinks, valentinesStay,
} from "../../../lib/valentines";
import { nyeItemListSchema as seasonItemListSchema } from "../../../lib/newYearsEve";
import styles from "../../guides/guides.module.css";
import { styleHtml } from "../../../lib/styleHtml";
import { WF_PLACE_CARD_CSS } from "../../components/css";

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
  const url = shareUrl;
  const hero = guideContextPhoto("valentines-day-in-florida", { name: region.title }, { title: region.title, region: region.label, contextLocations: [region.label] }, { topic: "valentines" });
  const itemList = seasonItemListSchema(view.events, { siteUrl: SITE_URL, name: region.title, url });
  const breadcrumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Valentine's Day in Florida", item: SITE_URL + VALENTINES_HUB_PATH },
    { "@type": "ListItem", position: 3, name: "Valentine's Day in " + region.label, item: url },
  ] };
  const quickSummary = valentinesRegionQuickSummary(region, view);
  const faq = valentinesRegionFaq(region, view);
  const crossLinks = valentinesRegionCrossLinks(region.id);
  const others = model.regions.filter((r) => r.hasPage && r.id !== region.id);
  const stay = valentinesStay(region.id, model.today);
  return <>
    <CommerceClickBeacon surface={VALENTINES_SURFACE} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }} />
    {itemList.numberOfItems ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} /> : null}
    <SeasonalEditorialPage title={region.title} summary={<>
      <section className={styles.q1Answer} data-q1-answer-box="" aria-label="Quick answer">
        <strong>Quick answer</strong>
        <p>{quickSummary}</p>
      </section>
      <p>{summary(region, view)}</p>
    </>} region={region.label} image={hero}
      facts={{ when: "February 12 to 15, 2027", cost: "Prices vary by plan", audience: "Couples looking for a date" }}
      backHref={VALENTINES_HUB_PATH} backLabel="All of Florida" jumpHref="#vday-listings" jumpLabel="See Valentine's plans"
      actions={<ShareButton url={shareUrl} title={region.title} text={region.description} tone="dark" event="page_share" meta={{ surface: "valentines_region", region: region.id }} />}>
      <style data-vday-card-css="" dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS)} />
      <div data-valentines-region={region.id}>
        <section className={styles.section} aria-labelledby="vday-region-table">
          <div className={styles.sectionHead}><h2 id="vday-region-table">Valentine&rsquo;s 2027 in {region.label}: quick facts</h2><span>Feb 12 to 15</span></div>
          <div style={{ overflowX: "auto", overscrollBehaviorX: "contain" }} data-q1-table-wrap="">
            <table className={styles.q1Table} data-q1-table="">
              <caption className={styles.q1SrOnly}>Quick facts for Valentine&rsquo;s Day 2027 in {region.place}</caption>
              <thead>
                <tr>
                  <th scope="col">Plan Option</th>
                  <th scope="col">Area / Timing</th>
                  <th scope="col">Cost / Status</th>
                </tr>
              </thead>
              <tbody>
                {view.experiences.slice(0, 4).map((x) => (
                  <tr key={x.key}>
                    <th scope="row">{x.name}</th>
                    <td>{x.place}{x.duration ? ` · ${x.duration}` : ""}</td>
                    <td>{x.price} ({x.rating.toFixed(1)}★ on Viator)</td>
                  </tr>
                ))}
                {view.events.slice(0, 4).map((e) => (
                  <tr key={e.key}>
                    <th scope="row">{e.detailHref ? <a href={e.detailHref}>{e.name}</a> : e.name}</th>
                    <td>{e.city} · {e.when}</td>
                    <td>{e.price || "Check event listing"}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </section>
        <section id="vday-listings" className={styles.section} aria-labelledby="vday-h">
          <div className={styles.sectionHead}><h2 id="vday-h">Valentine&rsquo;s plans in {region.place}</h2><span>{view.count} picks</span></div>
          <ValentinesRegionBlock region={view} surface={VALENTINES_SURFACE} />
          <ValentinesStayBox stay={stay} />
          <ValentinesListingNote />
        </section>
        <RegionFaqBlock regionLabel={region.label} faq={faq} />
        <section className={styles.section} aria-labelledby="vday-more">
          <div className={styles.sectionHead}><h2 id="vday-more">More Valentine&rsquo;s ideas</h2></div>
          <ul className={styles.relatedLinks}>
            <li><a href={VALENTINES_HUB_PATH}>Valentine&rsquo;s Day across Florida</a></li>
            {crossLinks.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}
            {others.map((r) => <li key={r.id}><a href={r.path}>Valentine&rsquo;s Day in {r.label}</a></li>)}
            <li><a href="/florida-events">Every upcoming Florida event</a></li>
          </ul>
        </section>
      </div>
    </SeasonalEditorialPage>
  </>;
}
