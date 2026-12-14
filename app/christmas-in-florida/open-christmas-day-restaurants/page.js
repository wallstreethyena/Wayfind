import { SITE_URL } from "../../../lib/site";
import { styleHtml } from "../../../lib/styleHtml.js";
import ShareButton from "../../components/ShareButton";
import NewsletterSignup from "../../components/NewsletterSignup";
import ChristmasTickets from "../../components/ChristmasTickets";
import GuidePlaceCard from "../../components/GuidePlaceCard";
import { GuidePickWhere } from "../../guides/[slug]/GuidePickWhere";
import { GuideCommissionLine } from "../../components/GuideCommissionLine";
import { WF_PLACE_CARD_CSS } from "../../components/css";
import { christmasTopPicks } from "../../../lib/christmasTickets.js";
import { christmasPageData } from "../../../lib/christmasPageData";
import {
  CHRISTMAS_DAY_DINING_PATH, CHRISTMAS_DAY_DINING_PAGE, christmasDayDiningGroups,
  christmasDayDiningHook, christmasDayPlaceCard,
} from "../../../lib/christmasDayDining2026.js";

// One Christmas Day dining page for Tampa, St. Pete, Clearwater Beach, and
// Sarasota. Same holiday shell as /christmas-in-florida/[topic]. Place cards
// are the shared GuidePlaceCard. Town sections use the topic page's section
// pattern. No new card, rail, or layout.
export const revalidate = 900;
export const dynamic = "force-static";

const page = CHRISTMAS_DAY_DINING_PAGE;

export function generateMetadata() {
  const url = SITE_URL + CHRISTMAS_DAY_DINING_PATH;
  const imageUrl = SITE_URL + "/christmas/share-christmas-v1.png";
  return {
    title: page.title + " | Wayfind",
    description: page.description,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    openGraph: { title: page.title, description: page.description, url, siteName: "Wayfind", type: "website", images: [{ url: imageUrl, alt: page.h1 + " on Wayfind", width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: [{ url: imageUrl, alt: page.h1 + " on Wayfind" }] },
  };
}

const CSS = `
.xt{scroll-margin-top:calc(var(--wf-fixed-top,0px) + 78px);margin-top:18px}
.xt-count{font-size:15px;line-height:1.5;color:var(--cream,#FFF6F0);margin:0 0 6px;font-weight:700}
.xt-updated{font-size:13px;color:var(--soft,#E2BBA8);margin:0 0 14px}
.xt-region{margin:0 0 30px;scroll-margin-top:calc(var(--wf-fixed-top,0px) + 78px)}
.xt-region h2{font-size:22px;line-height:1.25;margin:0 0 14px;color:var(--cream,#FFF6F0);padding-bottom:8px;border-bottom:1px solid rgba(232,180,138,.3)}
.xt-place{margin:0 0 22px}
.xt-area{margin:10px 0 0;color:var(--cream,#FFF6F0);font-size:14px;font-weight:750}
.xt-facts{margin:6px 0 0;color:var(--muted,#F0D3C4);font-size:15px;line-height:1.5}
.xt-facts a{color:#F5C451;font-weight:800}
.xt-empty{padding:18px;border:1px solid rgba(232,180,138,.35);border-radius:14px;background:#230710aa;color:var(--muted,#F0D3C4)}
.xt-panel{margin:30px 0 0;padding:18px;border:1px solid rgba(232,180,138,.35);border-radius:16px;background:linear-gradient(180deg,#3a0a14cc,#230710cc)}
.xt-panel h2{font-size:20px;margin:0 0 12px;color:var(--cream,#FFF6F0)}
.xt-pills{display:flex;flex-wrap:wrap;gap:8px;margin:0;padding:0;list-style:none}
.xt-pills a{display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border:1px solid #E8B48A66;border-radius:999px;background:#18020838;color:#FFE9C8;font-size:14px;font-weight:750;text-decoration:none}
.xt-pills a[data-hub-link]{background:linear-gradient(180deg,#FFE9C8,#E8C395);border-color:#E8B48A;color:#3D0914}
.xt-faq h3{font-size:16px;margin:16px 0 4px;color:var(--cream,#FFF6F0)}
.xt-faq h3:first-of-type{margin-top:0}
.xt-faq p{margin:0;color:var(--muted,#F0D3C4);font-size:15px;line-height:1.55}
.xt-signup{margin:30px 0 0}
`;

function schema() {
  const url = SITE_URL + CHRISTMAS_DAY_DINING_PATH;
  const groups = christmasDayDiningGroups();
  const items = groups.flatMap((group) => group.places);
  return {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": url,
        url,
        name: page.title,
        description: page.description,
        dateModified: "2026-12-14",
        mainEntity: {
          "@type": "ItemList",
          numberOfItems: items.length,
          itemListElement: items.map((place, i) => ({
            "@type": "ListItem",
            position: i + 1,
            name: place.name + ", " + place.area,
            url: place.sourceUrl,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Christmas in Florida", item: SITE_URL + "/christmas-in-florida" },
          { "@type": "ListItem", position: 3, name: page.h1, item: url },
        ],
      },
      {
        "@type": "FAQPage",
        mainEntity: page.faq.map(([q, a]) => ({ "@type": "Question", name: q, acceptedAnswer: { "@type": "Answer", text: a } })),
      },
    ],
  };
}

export default async function OpenChristmasDayRestaurantsPage() {
  const { tickets } = await christmasPageData();
  const groups = christmasDayDiningGroups();
  const listed = groups.reduce((n, group) => n + group.places.length, 0);
  const model = { ...tickets, chrome: { ...tickets.chrome, title: page.h1, lede: page.intro } };
  const topPicks = christmasTopPicks(tickets);
  const shareUrl = SITE_URL + CHRISTMAS_DAY_DINING_PATH;
  const share = <ShareButton url={shareUrl} title={page.title} text={page.description} tone="dark" label="Share" event="page_share" meta={{ surface: "christmas_day_dining", slug: "open-christmas-day-restaurants" }} />;
  const listings = <div id="christmas-day-dining" className="xt" data-christmas-day-dining="">
    <style dangerouslySetInnerHTML={styleHtml(`${WF_PLACE_CARD_CSS}${CSS}`)} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema()).replace(/</g, "\\u003c") }} />
    <p className="xt-count">{listed} restaurants grouped by town.</p>
    <p className="xt-updated">Plans come from each restaurant&apos;s own site. Call ahead, because holiday plans can change. Last checked December 2026.</p>
    {groups.map((group) => <section key={group.id} id={group.id} className="xt-region" aria-label={"Open on Christmas Day in " + group.label}>
      <h2>{group.label}</h2>
      {group.places.length ? group.places.map((place, index) => {
        const hook = christmasDayDiningHook(place);
        return <article key={place.id} id={place.id} className="xt-place" data-christmas-day-place={place.id} data-town={group.id}>
          <GuidePlaceCard
            place={christmasDayPlaceCard(place)}
            rank={index + 1}
            editorial={hook}
            hideMissingPhoto={!place.photo}
            href={place.placeId ? undefined : place.sourceUrl}
          />
          <p className="xt-area">{place.area}</p>
          <GuidePickWhere where={{ address: place.address, mapsUrl: place.mapsUrl }} />
          <p className="xt-facts">{place.when}</p>
          <p className="xt-facts">{place.price}</p>
          {place.note ? <p className="xt-facts">{place.note}</p> : null}
          <p className="xt-facts"><a href={place.sourceUrl}>Restaurant site</a></p>
        </article>;
      }) : <p className="xt-empty">No {group.label} restaurant was confirmed open on December 25, 2026 from its own site on this check.</p>}
    </section>)}
    {tickets.hasAffiliate ? <div className="xm-foot"><GuideCommissionLine /></div> : null}
    <nav className="xt-panel" aria-label="More Christmas in Florida">
      <h2>More Christmas in Florida</h2>
      <ul className="xt-pills">
        <li><a href="/christmas-in-florida" data-hub-link="">Everything on for Christmas</a></li>
        <li><a href="/christmas-in-florida/tampa-bay">Christmas events in Tampa Bay</a></li>
        <li><a href="/christmas-in-florida/sarasota-bradenton">Christmas events in Sarasota and Bradenton</a></li>
      </ul>
    </nav>
    <section className="xt-panel xt-faq" aria-label="Questions">
      <h2>Good to know</h2>
      {page.faq.map(([q, a]) => <div key={q}><h3>{q}</h3><p>{a}</p></div>)}
    </section>
    <div className="xt-signup"><NewsletterSignup source="christmas" back={CHRISTMAS_DAY_DINING_PATH} heading="Never miss a Christmas weekend" style={{ padding: 0, margin: "0 0 24px" }} /></div>
  </div>;
  return <ChristmasTickets model={model} topPicks={topPicks} share={share} browse={listings}
    surface="christmas_day_dining" filtersId={null} listId="christmas-day-dining" />;
}
