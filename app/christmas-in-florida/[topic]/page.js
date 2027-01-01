import { SITE_URL } from "../../../lib/site";
import { styleHtml } from "../../../lib/styleHtml.js";
import ShareButton from "../../components/ShareButton";
import NewYearsNextStrip from "../../components/NewYearsNextStrip";
import { loadNyeTicketPicks } from "../../../lib/nyeNextPicks.js";
import NewsletterSignup from "../../components/NewsletterSignup";
import ChristmasTickets from "../../components/ChristmasTickets";
import { christmasSeasonOver } from "../../../lib/christmasBackdrop.js";
import { ChristmasBrowseCardGroup } from "../../components/ChristmasBrowse";
import { GuideCommissionLine } from "../../components/GuideCommissionLine";
import StayCityPicks from "../../components/StayCityPicks.js";
import { cityStayPicks, christmasTopicStayBases } from "../../../lib/stayCities.js";
import { homesSurfaceFor } from "../../../lib/stayNearby.js";
import { christmasTopPicks } from "../../../lib/christmasTickets.js";
import { christmasTopicPageData } from "../../../lib/christmasTopicData.js";
import {
  CHRISTMAS_TOPIC_SLUGS, christmasTopicPage, christmasTopicPath,
  groupChristmasTopicCards, christmasTopicSchema, christmasTopicLinks, christmasTopicMap, christmasTopicLongDate,
  christmasRegionLinks, CHRISTMAS_TOPIC_GUIDES,
} from "../../../lib/christmasTopicPages.js";
import { GUIDES } from "../../../lib/guides";
import { currentGuides } from "../../../lib/guideLifecycle";
import { isSeoRedirectedPath } from "../../../lib/seoRedirects.js";
import { NYE_HUB_PATH, nyeRegionCrossLinkFor, nyeSeasonActive } from "../../../lib/newYearsEve.js";
import { FLORIDA_MAP_PATH, FLORIDA_MAP_W, FLORIDA_MAP_H } from "../../../lib/floridaMap.js";

// Christmas overview pages (owner, 2026-11-25): one page per search people
// type ("florida christmas parades 2026", "zoo lights 2026", "nutcracker
// florida"), listing every matching listing from the statewide Christmas
// directory with a link to its own event page. lib/christmasTopicPages.js has
// the why and the Search Console numbers.
//
// One cached copy per topic, refreshed in the background like the hub
// (/christmas-in-florida). The page reads nothing from the request.
//
// 2026-12-04 (owner: "All of these need to have the same standard as the
// Christmas in Florida page, right now it looks so basic"): every topic and
// region page renders inside the hub's own shell (ChristmasTickets: the red
// holiday backdrop, lights, snow, header, Ask Santa, top ticket picks with
// photos) and lists its events with the hub's one card (ChristmasBrowseCard),
// photos from the hub's photo pass. The page's own parts (stats, map, jump
// row, sections, links, questions) sit in that frame in the hub's colors.
export const revalidate = 900;
export const dynamic = "force-static";
export const dynamicParams = false;

export function generateStaticParams() {
  return CHRISTMAS_TOPIC_SLUGS.map((topic) => ({ topic }));
}

export function generateMetadata({ params }) {
  const topic = christmasTopicPage(params.topic);
  if (!topic) return {};
  const url = SITE_URL + christmasTopicPath(topic.slug);
  const imageUrl = SITE_URL + "/christmas/share-christmas-v1.png";
  const imageAlt = topic.h1 + " on Wayfind";
  return {
    title: topic.title + " | Wayfind",
    description: topic.description,
    keywords: topic.keywords,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    openGraph: { title: topic.title, description: topic.description, url, siteName: "Wayfind", type: "website", images: [{ url: imageUrl, alt: imageAlt, width: 1200, height: 630 }] },
    twitter: { card: "summary_large_image", title: topic.title, description: topic.description, images: [{ url: imageUrl, alt: imageAlt }] },
  };
}

// The hub's colors (app/components/ChristmasTickets.js .xm-page tokens): cream
// text, warm muted copy, gold accents, pills like the hub's Christmas guides row.
const CSS = `
.xt{scroll-margin-top:calc(var(--wf-fixed-top,0px) + 78px);margin-top:18px}
/* Only the page's own text links: a card's buttons keep the hub card's colors. */
.xt-empty a{color:#FFE9C8}
.xt-count{font-size:15px;line-height:1.5;color:var(--cream,#FFF6F0);margin:0 0 6px;font-weight:700}
.xt-updated{font-size:13px;color:var(--soft,#E2BBA8);margin:0 0 14px}.xt-guide{font-size:14px;color:var(--muted,#F0D3C4);margin:0 0 18px}.xt-guide a{color:#F5C451;font-weight:800}
.xt-jump{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 22px;padding:0;list-style:none}
.xt-jump a{display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border:1px solid #E8B48A66;border-radius:999px;font-size:14px;font-weight:750;text-decoration:none;color:#FFE9C8;background:#230710aa}
.xt-jump a:focus-visible,.xt-pills a:focus-visible{outline:2px solid #FFE9C8;outline-offset:3px}
/* Phones (owner 2026-12-03): the region buttons are one swipeable row, not a
   wall of wrapped chips between the reader and the listings. */
@media(max-width:600px){.xt-jump{flex-wrap:nowrap;overflow-x:auto;overscroll-behavior-x:contain;scrollbar-width:none;-webkit-overflow-scrolling:touch;margin:0 -16px 18px;padding:0 16px 4px}.xt-jump::-webkit-scrollbar{display:none}.xt-jump li{flex:0 0 auto}.xt-jump a{white-space:nowrap}}
.xt-region{margin:0 0 30px;scroll-margin-top:calc(var(--wf-fixed-top,0px) + 78px)}
.xt-region h2{font-size:22px;line-height:1.25;margin:0;color:var(--cream,#FFF6F0);padding-bottom:8px;border-bottom:1px solid rgba(232,180,138,.3)}
.xt-empty{padding:18px;border:1px solid rgba(232,180,138,.35);border-radius:14px;background:#230710aa;color:var(--muted,#F0D3C4)}
.xt-panel{margin:30px 0 0;padding:18px;border:1px solid rgba(232,180,138,.35);border-radius:16px;background:linear-gradient(180deg,#3a0a14cc,#230710cc)}
.xt-panel h2{font-size:20px;margin:0 0 12px;color:var(--cream,#FFF6F0)}
.xt-pills{display:flex;flex-wrap:wrap;gap:8px;margin:0 0 14px;padding:0;list-style:none}
.xt-pills a{display:inline-flex;align-items:center;min-height:40px;padding:0 14px;border:1px solid #E8B48A66;border-radius:999px;background:#18020838;color:#FFE9C8;font-size:14px;font-weight:750;text-decoration:none}
.xt-pills a[data-hub-link]{background:linear-gradient(180deg,#FFE9C8,#E8C395);border-color:#E8B48A;color:#3D0914}
.xt-faq h3{font-size:16px;margin:16px 0 4px;color:var(--cream,#FFF6F0)}
.xt-faq h3:first-of-type{margin-top:0}
.xt-faq p{margin:0;color:var(--muted,#F0D3C4);font-size:15px;line-height:1.55}
.xt-map{margin:0 0 22px;padding:12px;border:1px solid rgba(232,180,138,.35);border-radius:16px;background:#230710aa}
.xt-map svg{display:block;width:100%;max-width:560px;height:auto;margin:0 auto}
.xt-map figcaption{display:flex;flex-wrap:wrap;gap:6px 16px;justify-content:center;margin-top:8px;font-size:13px;color:var(--muted,#F0D3C4)}
.xt-key{display:inline-flex;align-items:center;gap:6px}
.xt-key i{display:inline-block;width:10px;height:10px;border-radius:50%}
.xt-key-note{flex-basis:100%;text-align:center;font-size:12px;color:var(--soft,#E2BBA8)}
.xt-signup{margin:30px 0 0}
`;

const label = (n, word) => (n === 1 ? word : word + "s");
const STREET_DOT = "#F5C451";
const BOAT_DOT = "#7DD3FC";

// The parades map (owner, 2026-11-25): one dot per listing with a real venue
// coordinate, each linking to its event page. Plain server SVG, no map library.
function TopicMap({ map, label }) {
  if (!map || !map.points.length) return null;
  const dot = (p) => {
    const title = [p.name, p.city, p.date ? christmasTopicLongDate(p.date) : null].filter(Boolean).join(", ");
    const c = <circle cx={p.x} cy={p.y} r="4.4" fill={p.boat ? BOAT_DOT : STREET_DOT} stroke="#2C0610" strokeWidth="1.2"><title>{title}</title></circle>;
    return p.href ? <a key={p.id} href={p.href} aria-label={title}>{c}</a> : <g key={p.id}>{c}</g>;
  };
  return <figure className="xt-map">
    <svg viewBox={`0 0 ${FLORIDA_MAP_W} ${FLORIDA_MAP_H}`} role="img" aria-label={`Map of ${map.points.length} ${label.toLowerCase()} across Florida`}>
      <path d={FLORIDA_MAP_PATH} fill="#4a0e1a" stroke="#E8B48A88" strokeWidth="1" />
      {map.points.filter((p) => !p.boat).map(dot)}
      {map.points.filter((p) => p.boat).map(dot)}
    </svg>
    <figcaption><span className="xt-key"><i style={{ background: STREET_DOT }} />Street parade</span><span className="xt-key"><i style={{ background: BOAT_DOT }} />Boat parade</span><span className="xt-key-note">Tap a dot for its page. Map outline: US Census.</span></figcaption>
  </figure>;
}

const STAY_SURFACE = "christmas_topic_stay";

export default async function ChristmasTopicPage({ params }) {
  const topic = christmasTopicPage(params.topic);
  // dynamicParams = false: an unknown topic is a 404 before this runs.
  if (!topic) return null;
  const { today, cards, tickets } = await christmasTopicPageData(topic.slug);
  const groups = groupChristmasTopicCards(cards, today, { groupBy: topic.groupBy || "region" });
  const isRegion = topic.kind === "region";
  const map = topic.map ? christmasTopicMap(cards, today) : null;
  const schema = christmasTopicSchema(topic, groups, SITE_URL, today);
  const path = christmasTopicPath(topic.slug);
  const others = christmasTopicLinks().filter((l) => l.href !== path);
  const regions = christmasRegionLinks().filter((l) => l.href !== path);
  const nyeRegionLink = isRegion ? nyeRegionCrossLinkFor(topic.slug, today) : null;
  const showNyeHub = !nyeRegionLink && nyeSeasonActive(today);
  const guideSlug = CHRISTMAS_TOPIC_GUIDES[topic.slug];
  const guide = guideSlug && !isSeoRedirectedPath("/guides/" + guideSlug) ? currentGuides(GUIDES)[guideSlug] : null;
  const topPicks = christmasTopPicks(tickets);
  const hasPartner = cards.some((c) => c.ticketRow && c.ticketRow.cta && c.ticketRow.cta.kind === "affiliate");
  const model = { ...tickets, chrome: { ...tickets.chrome, title: topic.h1, lede: topic.intro } };
  const shareUrl = SITE_URL + christmasTopicPath(topic.slug);
  const share = <ShareButton url={shareUrl} title={topic.title} text={topic.description} tone="dark" label="Share" event="page_share" meta={{ surface: "christmas_topic", slug: topic.slug }} />;
  const updated = christmasTopicLongDate(today);
  // 2026-12-22 (owner: hotel and Vrbo picks "in more places"): a region page
  // offers its own towns as trip bases, every other topic the statewide list.
  const regionName = isRegion ? (topic.h1.match(/^Christmas Events in (.+) \d{4}$/) || [])[1] || null : null;
  const stayPicks = cityStayPicks({ surface: STAY_SURFACE, bases: christmasTopicStayBases(topic.slug), today });
  const nyePicks = await loadNyeTicketPicks({ today, max: 3 });
  const listings = <div id="christmas-topic-listings" className="xt" data-christmas-topic={topic.slug}>
    <style dangerouslySetInnerHTML={styleHtml(CSS)} />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    {/* New Year's Eve is next (owner 2026-12-22): Dec 20 to Dec 31 only. */}
    <NewYearsNextStrip picks={nyePicks} surface="christmas_topic_nye_next" />
    {cards.length ? <>
      {map ? <p className="xt-count" data-topic-stats>{topic.slug === "boat-parades"
          ? <>{map.total} {label(map.total, "boat parade")} in {map.cities} Florida {map.cities === 1 ? "town" : "towns"}.</>
          : <>{map.total} {label(map.total, "parade")} in {map.cities} Florida {map.cities === 1 ? "city" : "cities"}: {map.street} on the street and {map.boats} on the water.</>}
          {map.busiest ? ` The busiest night is ${christmasTopicLongDate(map.busiest.date)}, with ${map.busiest.n}.` : ""}</p>
        : <p className="xt-count">{cards.length} {cards.length === 1 ? "listing" : "listings"} across {groups.length} {isRegion ? (groups.length === 1 ? "town" : "towns") : (groups.length === 1 ? "region" : "regions")}, soonest first in each {isRegion ? "town" : "region"}.</p>}
      {updated ? <p className="xt-updated" data-topic-updated>Updated {updated}. Listings refresh through the day from each organizer&apos;s own page.</p> : null}
      {guide ? <p className="xt-guide" data-topic-guide>Want the short list? Read <a href={"/guides/" + guideSlug}>{guide.title}</a>.</p> : null}
      <TopicMap map={map} label={topic.label} />
      {groups.length > 1 ? <ul className="xt-jump" aria-label={isRegion ? "Jump to a town" : "Jump to a region"}>
        {groups.map((g) => <li key={g.id}><a href={"#" + g.id}>{g.region} ({g.cards.length})</a></li>)}
      </ul> : null}
      {groups.map((g) => <section key={g.id} id={g.id} className="xt-region" aria-label={topic.label + " in " + g.region}>
        <h2>{topic.label} in {g.region}</h2>
        <div className="xm-grid">
          <ChristmasBrowseCardGroup cards={g.cards} today={today} />
        </div>
      </section>)}
      {hasPartner ? <div className="xm-foot"><GuideCommissionLine /></div> : null}
    </> : <p className="xt-empty">No {topic.label.toLowerCase()} are listed right now. See <a href="/christmas-in-florida">everything on for Christmas in Florida</a>.</p>}
    {stayPicks.length ? <StayCityPicks picks={stayPicks} surface={STAY_SURFACE} homesSurface={homesSurfaceFor(STAY_SURFACE)}
      title={regionName ? `Where to stay in ${regionName} for Christmas` : "Where to stay for a Christmas trip"}
      sub={regionName ? "Coming from out of town? Pick a base and book a hotel or a whole home close to the events." : "Seeing these in another town? Pick a base and book a hotel or a whole home close by."} /> : null}
    <nav className="xt-panel" aria-label="More Christmas in Florida">
      <h2>More Christmas in Florida</h2>
      <ul className="xt-pills">
        <li><a href="/christmas-in-florida" data-hub-link="">Everything on for Christmas</a></li>
        {others.map((l) => <li key={l.href}><a href={l.href}>{l.label}</a></li>)}
        <li><a href="/reports/florida-holiday-lights-index-2026">Lights Index 2026</a></li>
        {nyeRegionLink ? (
          <li><a href={nyeRegionLink.href} data-christmas-nye-link={nyeRegionLink.id}>{nyeRegionLink.label}</a></li>
        ) : showNyeHub ? (
          <li><a href={NYE_HUB_PATH} data-christmas-nye-link="hub">New Year&rsquo;s Eve in Florida 2026</a></li>
        ) : null}
      </ul>
      {regions.length ? <>
        <h2>Christmas events by region</h2>
        <ul className="xt-pills" data-christmas-region-nav="">
          {regions.map((l) => <li key={l.href}><a href={l.href}>{l.label.replace(/^Christmas Events in /, "").replace(/ 2026$/, "")}</a></li>)}
        </ul>
      </> : null}
      <h2>Planning ahead for early 2027</h2>
      <ul className="xt-pills" data-christmas-q1-bridge="">
        <li><a href="/valentines-day-in-florida">Valentine&rsquo;s Day 2027</a></li>
        <li><a href="/spring-break-in-florida">Spring Break 2027</a></li>
        <li><a href="/florida/weekend/gasparilla-tampa">Gasparilla 2027 Tampa</a></li>
        <li><a href="/florida/weekend/manatees-crystal-river">Manatee Season 2027</a></li>
        <li><a href="/reports/florida-free-things-to-do-index-2027">2027 Free Things Index</a></li>
        <li><a href="/grand-openings">Florida Grand Openings</a></li>
      </ul>
    </nav>
    <section className="xt-panel xt-faq" aria-label="Questions">
      <h2>Good to know</h2>
      {topic.faq.map(([q, a]) => <div key={q}><h3>{q}</h3><p>{a}</p></div>)}
    </section>
    <div className="xt-signup"><NewsletterSignup source="christmas" back={path} heading={christmasSeasonOver(today) ? "Your weekend, sorted" : "Never miss a Christmas weekend"} style={{ padding: 0, margin: "0 0 24px" }} /></div>
  </div>;
  return <ChristmasTickets model={model} topPicks={topPicks} share={share} browse={listings}
    surface="christmas_topic_page" filtersId={null} listId="christmas-topic-listings" />;
}
