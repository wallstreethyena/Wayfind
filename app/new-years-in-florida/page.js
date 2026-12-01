import { SITE_URL } from "../../lib/site";
import SeasonalSearchHub from "../components/SeasonalSearchHub";
import GuideArticleHero from "../components/GuideArticleHero";
import ShareButton from "../components/ShareButton";
import { pageShareUrl } from "../../lib/pageShareUrl";
import NewYearsEveListings from "../components/NewYearsEveListings";
import NewYearsEveRails from "../components/NewYearsEveRails";
import { WF_PLACE_CARD_CSS } from "../components/css";
import { styleHtml } from "../../lib/styleHtml.js";
import { nyeThemedRails } from "../../lib/newYearsEveRails.js";
import { siteTodayParts } from "../../lib/siteTime.js";
import { guideContextPhoto } from "../../lib/guideContextPhotos.js";
import { seasonalSearchHub } from "../../lib/seasonalSearch";
import { nyePageModel } from "../../lib/newYearsEveData";
import { NYE_HUB_PATH, nyeItemListSchema } from "../../lib/newYearsEve";
import styles from "../guides/guides.module.css";

// 2026-11-25 (owner: "build the seasonal pages ... start working on New
// Year's Eve"). The hub leads with the actual Dec 31 listings (curated
// wf_events rows plus Ticketmaster-listed shows, lib/newYearsEve.js), then the
// planning guide underneath. Rendered per request from the hourly cached
// event list: a build-time read is a deliberate skip and must never be served.
export const dynamic = "force-dynamic";

const URL_ = SITE_URL + NYE_HUB_PATH;
// The query people type ("new years eve florida 2026") leads; no counts in
// the title, because a cached title would go stale.
const titleFor = (year) => `New Year's Eve in Florida ${year}: Fireworks, Countdowns and Parties`;
const description = "Plan New Year's Eve in Florida. Find free fireworks, family countdowns and ticketed parties by category and area.";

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

const LINK = { color: "#fde68a", display: "inline-flex", alignItems: "center", minHeight: 44 };

export default async function Page() {
  const model = await nyePageModel();
  const title = titleFor(model.year);
  const rails = nyeThemedRails(model.all);
  const hub = seasonalSearchHub("new-years-in-florida");
  const hero = guideContextPhoto("new-years-in-florida", { name: title }, hub, { topic: "newyear" });
  const free = model.all.filter((c) => c.price === "Free").length;
  const areas = model.regions.filter((r) => r.count > 0).length + (model.elsewhere.length ? 1 : 0);
  const itemList = nyeItemListSchema(model.all, { siteUrl: SITE_URL, name: title, url: URL_ });
  return <>
    <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS + `
      .wf-nye-topics{display:flex;gap:8px;flex-wrap:wrap;margin:24px 0}
      .wf-nye-topics a{display:inline-flex;align-items:center;min-height:44px;padding:0 12px;border:1px solid #443821;border-radius:999px;color:#fde68a;font-size:13px;text-decoration:none}
      .wf-nye-topics a:hover,.wf-nye-topics a:focus-visible{border-color:#fde68a}
      .wf-nye-rail{margin:0 0 28px;scroll-margin-top:24px;min-width:0}
    `)} />
    {itemList.numberOfItems ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} /> : null}
    <div className={styles.page} data-nye-hub="" style={{ paddingBottom: 0 }}>
      <GuideArticleHero title={title} description={hub.intro} category="New Year's Eve" region="Florida" image={hero}
        backHref="/" backLabel="Wayfind" jumpHref={rails.length ? "#nye-rails" : model.all.length ? "#nye-listings" : undefined} jumpLabel="See Dec 31 plans"
        actions={<ShareButton url={pageShareUrl("/new-years-in-florida")} title={title} text={description} tone="dark" event="page_share" meta={{ surface: "nye_hub" }} />}>
        {model.all.length ? <p style={{ margin: 0, color: "#f3e7c4", fontSize: 15, lineHeight: 1.5 }}>
          Find {model.all.length} New Year&rsquo;s Eve plans across {areas} parts of Florida{free ? `, ${free} of them free` : ""}.
        </p> : null}
      </GuideArticleHero>
      <NewYearsEveRails rails={rails} />
      {model.all.length ? <NewYearsEveListings model={model} /> : <p>New Year&rsquo;s Eve listings will appear here as organizers confirm their plans.</p>}
      <section className={styles.section} aria-labelledby="nye-more">
        <div className={styles.sectionHead}><h2 id="nye-more">More New Year&rsquo;s Eve ideas</h2></div>
        <ul style={{ margin: 0, paddingLeft: 18 }}>
          {model.year === 2026 ? <li><a href="/guides/florida-new-years-eve-2026" style={LINK}>Florida New Year&rsquo;s Eve 2026 guide: early countdowns for kids and the best fireworks</a></li> : null}
          {model.regions.filter((r) => r.blog).map((r) => <li key={r.id}><a href={r.blog.href} style={LINK}>{r.blog.label}</a></li>)}
          <li><a href="/christmas-in-florida" style={LINK}>Christmas in Florida: light shows that run past New Year&rsquo;s</a></li>
          <li><a href="/valentines-day-in-florida" style={LINK}>Valentine&rsquo;s Day in Florida: sunset cruises, date ideas and events</a></li>
          <li><a href="/spring-break-in-florida" style={LINK}>Spring break in Florida: festivals and events in March</a></li>
        </ul>
      </section>
    </div>
    {model.year === 2026 ? <SeasonalSearchHub slug="new-years-in-florida" seoOnly /> : null}
  </>;
}
