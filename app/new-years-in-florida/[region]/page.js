import { notFound } from "next/navigation";
import { SITE_URL } from "../../../lib/site";
import { fitSeoTitle } from "../../../lib/seoTitleFit.js";
import SeasonalEditorialPage from "../../components/SeasonalEditorialPage";
import ShareButton from "../../components/ShareButton";
import CommerceClickBeacon from "../../components/CommerceClickBeacon";
import { NyeCardGrid, NyeListingNote } from "../../components/NewYearsEveListings";
import { guideContextPhoto } from "../../../lib/guideContextPhotos.js";
import { seasonalSearchHub } from "../../../lib/seasonalSearch";
import { nyePageModel } from "../../../lib/newYearsEveData";
import { NYE_HUB_PATH, nyeFaqSchema, nyeItemListSchema, nyeRegion, nyeRegionCityHub, nyeRegionFaq, nyeRegionPath, nyeRegionQ1Links } from "../../../lib/newYearsEve";
import { nyeSarasotaPhoto } from "../../../lib/newYearsSarasotaPhotos.js";
import { siteTodayParts } from "../../../lib/siteTime.js";
import { eventClockLabel } from "../../../lib/eventVisitFacts.js";
import styles from "../../guides/guides.module.css";
import NewYearsHub from "../page.js";
import NewYearsBookNight from "../../components/NewYearsBookNight";
import { NYE_MIN_TOPIC_EVENTS, nyeLiveTopics, nyeTopic, nyeTopicCards, nyeTopicPath } from "../../../lib/newYearsEveTopics.js";

// /new-years-in-florida/<region>: one area's Dec 31, 2026 listings, for
// searches like "new years eve tampa 2026". A region with fewer than
// NYE_MIN_REGION_EVENTS real listings has no page (404) and no sitemap row, so
// no thin page is offered to search engines. Per request, like the hub.
export const dynamic = "force-dynamic";

// Topic pages (lib/newYearsEveTopics.js) share this segment with the areas:
// /new-years-in-florida/fireworks renders the hub's own page narrowed to its
// listings. Area ids and topic slugs never overlap (checked in
// scripts/test-new-years-topics.mjs).
function topicMetadata(topic) {
  const year = siteTodayParts().y;
  const url = SITE_URL + nyeTopicPath(topic.slug);
  const title = topic.title(year);
  const description = topic.description(year);
  const imageUrl = SITE_URL + (year === 2026 ? "/og/florida-new-years-eve-2026.jpg" : "/api/og?t=" + encodeURIComponent(title));
  return {
    title: fitSeoTitle([title, topic.h1(year)], { budget: 50 }),
    description,
    keywords: topic.keywords,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
    openGraph: { title, description, url, type: "website", siteName: "Wayfind", images: [{ url: imageUrl, alt: topic.h1(year) + " on Wayfind", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title, description, images: [{ url: imageUrl, alt: topic.h1(year) + " on Wayfind" }] },
  };
}

export function generateMetadata({ params }) {
  const topic = nyeTopic(params?.region);
  if (topic) return topicMetadata(topic);
  const region = nyeRegion(params?.region);
  if (!region) return { title: "New Year's Eve in Florida | Wayfind", robots: { index: false } };
  const url = SITE_URL + nyeRegionPath(region.id);
  const year = siteTodayParts().y;
  const title = region.title.replace("2026", String(year));
  const description = year === 2026 ? region.description : "Find verified New Year’s Eve " + year + " events in " + region.label + ".";
  const hasArtwork = region.id === "sarasota-bradenton" && year === 2026;
  const imageUrl = SITE_URL + (hasArtwork
    ? "/og/sarasota-bradenton-new-years-eve-2026.jpg"
    : "/api/og?t=" + encodeURIComponent(title));
  const imageAlt = hasArtwork
    ? "Happy New Year 2027 in Sarasota and Bradenton, with blue and orange neon reflected in the water."
    : undefined;
  // The heading leads; its shorter twin takes over when the heading would be cut on a phone.
  const searchTitle = fitSeoTitle([title, region.shortTitle && region.shortTitle.replace("2026", String(year))], { budget: 50 });
  return {
    title: searchTitle,
    description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { "max-image-preview": "large" } },
    openGraph: {
      title, description, url, type: "website", siteName: "Wayfind",
      images: [{ url: imageUrl, alt: imageAlt, width: 1200, height: 630, type: hasArtwork ? "image/jpeg" : undefined }],
    },
    twitter: { card: "summary_large_image", title, description, images: [{ url: imageUrl, alt: imageAlt }] },
  };
}

// A plain summary built only from the listings below (no outside claims).
function summary(region, cards) {
  const free = cards.filter((c) => c.price === "Free");
  const fireworks = cards.filter((c) => c.fireworks);
  const timed = cards.filter((c) => eventClockLabel(c.time));
  const first = timed[0];
  const parts = [`For December 31, Wayfind has ${cards.length} plans in ${region.place}`];
  if (free.length) parts[0] += `, ${free.length} of them free`;
  parts[0] += ".";
  if (fireworks.length) parts.push(`${fireworks.length === 1 ? "One lists" : fireworks.length + " list"} fireworks: ${fireworks.map((c) => c.name).join(", ")}.`);
  if (first) parts.push(`The earliest start is ${eventClockLabel(first.time)} (${first.name}).`);
  return parts.join(" ");
}

async function TopicPage({ topic }) {
  // Like the hub, a failed events read degrades to the repo's own listings
  // rather than a 500; only a healthy read with too few listings is a 404.
  const model = await nyePageModel();
  if (!model.degraded && nyeTopicCards(topic, model).length < NYE_MIN_TOPIC_EVENTS) notFound();
  return <NewYearsHub topic={topic.slug} />;
}

export default async function Page({ params }) {
  const topic = nyeTopic(params?.region);
  if (topic) return <TopicPage topic={topic} />;
  const region = nyeRegion(params?.region);
  if (!region) notFound();
  const model = await nyePageModel({ strict: true });
  const view = model.regions.find((r) => r.id === region.id);
  if (!view || !view.hasPage) notFound();
  const photosById = region.id === "sarasota-bradenton" && model.year === 2026
    ? new Map(view.cards.map((card) => [card.id, nyeSarasotaPhoto(card)]))
    : undefined;
  const shareUrl = SITE_URL + view.path;
  const url = shareUrl;
  const hub = seasonalSearchHub("new-years-in-florida");
  const hero = guideContextPhoto("new-years-in-florida", { name: view.title }, { ...hub, contextLocations: [region.label] }, { topic: "newyear" });
  const itemList = nyeItemListSchema(view.cards, { siteUrl: SITE_URL, name: view.title, url });
  const collection = {
    "@context": "https://schema.org",
    "@type": "CollectionPage",
    "@id": url,
    url,
    name: view.title,
    description: view.description,
    isPartOf: { "@type": "WebSite", name: "Wayfind", url: SITE_URL },
  };
  const faq = nyeRegionFaq(view, model);
  const faqSchema = nyeFaqSchema(faq);
  const breadcrumbs = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "New Year's Eve in Florida", item: SITE_URL + NYE_HUB_PATH },
    { "@type": "ListItem", position: 3, name: "New Year's Eve in " + region.label, item: url },
  ] };
  const others = model.regions.filter((r) => r.hasPage && r.id !== region.id);
  const cityHub = nyeRegionCityHub(region.id);
  const freeShows = region.id === "tampa-bay" && model.year === 2026 ? [
    { ids: ["armature-works-noon-years-eve-2026"], label: "Noon · Armature Works, Tampa",
      detail: "Powder fireworks for kids during the 10 a.m. to 2 p.m. family event. Rides and bounce play cost extra. Check posted parking rates." },
    { ids: ["st-pete-pier-nye-2026", "nye-on-the-pier-st-petersburg-2026"], label: "9 p.m. and midnight · St. Pete Pier",
      detail: "Watch from Spa Beach Park. Pier lots normally start at $2 per hour on Thursdays. Check event rates before parking." },
    { ids: ["tampa-riverwalk-nye-2026"], label: "Midnight · Tampa Riverwalk",
      detail: "Face the Convention Center basin for free public viewing. Garage event rates may apply. The separate VIP party is for ages 21 and up." },
  ].flatMap(show => {
    const card = view.cards.find(c => show.ids.includes(c.id) || show.ids.includes(c.slug));
    return card && (card.price === "Free" || card.jsonLd?.isAccessibleForFree === true) && card.officialHref
      ? [{ ...show, href: card.officialHref }] : [];
  }) : [];
  const q1Links = nyeRegionQ1Links(region.id);
  const topicLinks = nyeLiveTopics(model);
  return <>
    <CommerceClickBeacon surface="nye_hub" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(collection).replace(/</g, "\\u003c") }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(breadcrumbs).replace(/</g, "\\u003c") }} />
    {faq.length ? <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(faqSchema).replace(/</g, "\\u003c") }} /> : null}
    <SeasonalEditorialPage title={view.title} summary={summary(region, view.cards)} region={region.label} image={hero}
      facts={{ when: `December 31, ${model.year}`, cost: "Prices vary by event", audience: "People looking for a local countdown or celebration" }}
      backHref={NYE_HUB_PATH} backLabel="All of Florida" jumpHref="#nye-listings" jumpLabel="See Dec 31 plans"
      actions={<ShareButton url={shareUrl} title={view.title} text={view.description} tone="dark" event="page_share" meta={{ surface: "nye_region", region: region.id }} />}>
      <div data-nye-region={region.id}>
        {freeShows.length > 0 && <section className={styles.section} aria-labelledby="free-shows">
          <div className={styles.sectionHead}><h2 id="free-shows">Free New Year’s Eve fireworks in Tampa Bay</h2></div>
          {freeShows.map(show => <p key={show.href}>
            <strong>{show.label}</strong><br />{show.detail}{" "}
            <a href={show.href}>Official event details</a>
          </p>)}
        </section>}
        <section id="nye-listings" className={styles.section} aria-labelledby="nye-h">
          <div className={styles.sectionHead}><h2 id="nye-h">Dec 31 plans in {region.place}</h2><span>{view.count} plans</span></div>
          <NyeCardGrid cards={view.cards} photosById={photosById} />
          <NyeListingNote />
        </section>
        <NewYearsBookNight region={region.id} today={model.today} year={model.year} heading={`Book the rest of your night in ${region.label}`} id="nye-region-book" />
        {topicLinks.length ? (
          <section className={styles.section} aria-labelledby="nye-region-topics" data-nye-topic-nav="">
            <div className={styles.sectionHead}><h2 id="nye-region-topics">New Year&rsquo;s Eve across Florida by plan</h2></div>
            <ul className={styles.relatedLinks}>
              {topicLinks.map((t) => <li key={t.slug}><a href={t.path}>{t.label} on New Year&rsquo;s Eve in Florida ({t.count})</a></li>)}
            </ul>
          </section>
        ) : null}
        {faq.length ? (
          <section className={styles.section} aria-labelledby="nye-region-faq" data-nye-region-faq="">
            <div className={styles.sectionHead}><h2 id="nye-region-faq">New Year&rsquo;s Eve in {region.label}: common questions</h2></div>
            <div className={styles.q1FaqList}>
              {faq.map((item) => (
                <div key={item.q} className={styles.q1FaqItem}>
                  <h3>{item.q}</h3>
                  <p>{item.a}</p>
                </div>
              ))}
            </div>
          </section>
        ) : null}
        <section className={styles.section} aria-labelledby="nye-more">
          <div className={styles.sectionHead}><h2 id="nye-more">Plan the rest of the night &amp; early 2027</h2></div>
          <ul className={styles.relatedLinks}>
            {view.blog ? <li><a href={view.blog.href}>{view.blog.label}</a></li> : null}
            {cityHub ? <li><a href={cityHub.href}>{cityHub.label}</a></li> : null}
            <li><a href={NYE_HUB_PATH}>New Year&rsquo;s Eve across Florida</a></li>
            <li><a href="/christmas-in-florida">Christmas lights and holiday outings in Florida</a></li>
            <li><a href="/florida/this-weekend">This weekend in Florida</a></li>
            {q1Links.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}
            {others.map((r) => <li key={r.id}><a href={r.path}>New Year&rsquo;s Eve in {r.label}</a></li>)}
          </ul>
        </section>
      </div>
    </SeasonalEditorialPage>
  </>;
}
