// /florida/weekend: every Wayfind weekend itinerary, each built around the
// Florida events people search for most at that time of year
// (lib/weekendItineraries.js). Request time, not build time: the build-phase
// event read is a deliberate skip, so a prerendered hub would show no dates.
import { unstable_cache } from "next/cache";
import { SITE_URL } from "../../../lib/site";
import { socialMeta } from "../../../lib/socialMeta";
import { siteTodayStr } from "../../../lib/siteTime";
import { styleHtml } from "../../../lib/styleHtml.js";
import { WEEKEND_HUB_PATH, WEEKEND_ITINERARIES, weekendLabel, weekendPath, weekendHero } from "../../../lib/weekendItineraries.js";
import { readWeekendEvents } from "../../../lib/weekendItineraryRead.js";
import WeekendPhoto from "./WeekendPhoto";
import ShareButton from "../../components/ShareButton";
import { WEEKEND_CSS } from "./weekendCss.js";

export const dynamic = "force-dynamic";

const TITLE = "Florida Weekend Itineraries: Ready Made Plans | Wayfind";
const DESCRIPTION = "Ready made Friday to Sunday Florida plans for Christmas in Orlando and Tampa Bay, Gasparilla, manatee season, the State Fair and the Daytona 500.";

export const metadata = {
  metadataBase: new URL(SITE_URL),
  title: { absolute: TITLE },
  description: DESCRIPTION,
  alternates: { canonical: WEEKEND_HUB_PATH },
  ...socialMeta({ title: "Florida weekend itineraries", description: DESCRIPTION, url: SITE_URL + WEEKEND_HUB_PATH }),
};

const readHub = unstable_cache(async (today) => {
  const rows = await Promise.all(WEEKEND_ITINERARIES.map(async (it) => {
    const { events, weekend } = await readWeekendEvents(it, today);
    const hero = weekendHero(it, events);
    return { slug: it.slug, title: it.title, area: it.area, description: it.description, start: weekend ? weekend.fri : "9999-12-31", weekend: weekendLabel(weekend), image: hero ? hero.image : "", alt: hero ? hero.name : it.title };
  }));
  return rows.sort((a, b) => a.start.localeCompare(b.start) || a.slug.localeCompare(b.slug));
}, ["weekend-hub-v1"], { revalidate: 3600 });

export default async function WeekendHub() {
  const items = await readHub(siteTodayStr());
  const shareUrl = SITE_URL + WEEKEND_HUB_PATH;
  const url = shareUrl;
  const ld = [
    {
      "@context": "https://schema.org", "@type": "BreadcrumbList",
      itemListElement: [
        { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
        { "@type": "ListItem", position: 2, name: "Florida itineraries", item: SITE_URL + "/itineraries" },
        { "@type": "ListItem", position: 3, name: "Florida weekend itineraries", item: url },
      ],
    },
    {
      "@context": "https://schema.org", "@type": "ItemList", name: "Florida weekend itineraries", url,
      numberOfItems: items.length,
      itemListElement: items.map((x, i) => ({ "@type": "ListItem", position: i + 1, name: x.title, url: SITE_URL + weekendPath(x.slug) })),
    },
  ];
  return (
    <main className="wf-page-canvas wk-page" data-weekend-hub="">
      <style dangerouslySetInnerHTML={styleHtml(WEEKEND_CSS)} />
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ld).replace(/</g, "\\u003c") }} />
      <div className="wk-wrap">
        <nav className="wk-crumb" aria-label="Breadcrumb"><a href="/itineraries">‹ Florida itineraries</a></nav>
        <p className="wk-kicker">Florida weekends</p>
        <h1>Florida weekend itineraries</h1>
        <p className="wk-lede">Ready made Friday to Sunday plans for the weekends Florida searches for most, from Christmas lights to race day. Each one has the tickets, a day by day plan, dinner picks and hotels nearby, with dates from the event's own listing.</p>
        <div className="wk-actions"><ShareButton url={shareUrl} title="Florida weekend itineraries" text="Florida weekend itineraries on Wayfind" label="Share" event="weekend_hub_share" /></div>
        <div className="wk-hub-grid">
          {items.map((x) => <article key={x.slug} className="wk-card">
            <a href={weekendPath(x.slug)} className="wk-card-photo" aria-label={x.title}>
              {x.image ? <WeekendPhoto src={x.image} alt={x.alt} width={640} height={360} loading="lazy" fallbackText={x.title} /> : <span className="wk-card-ph">{x.title}</span>}
            </a>
            <div className="wk-card-body">
              <h3><a href={weekendPath(x.slug)}>{x.title}</a></h3>
              {x.weekend ? <p className="wk-when">Next: {x.weekend}</p> : <p className="wk-when">Next dates not announced yet</p>}
              <p className="wk-hook">{x.description}</p>
              <div className="wk-card-foot"><a className="wk-details" href={weekendPath(x.slug)}>See the plan</a></div>
            </div>
          </article>)}
        </div>
      </div>
    </main>
  );
}
