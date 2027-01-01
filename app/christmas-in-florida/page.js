import NewsletterSignup from "../components/NewsletterSignup";
import StayCityPicks from "../components/StayCityPicks.js";
import { cityStayPicks } from "../../lib/stayCities.js";
import { homesSurfaceFor } from "../../lib/stayNearby.js";
import AirportRides from "../components/AirportRides";
import { MAIN_AIRPORT_CODES, airportByCode } from "../../lib/airports.js";
import { SITE_URL } from "../../lib/site";
import { christmasCreatorPoster } from "../../lib/christmasCreatorPosters.js";
import { creatorCoversFor } from "../../lib/creatorCovers.js";
import SeasonalSearchHub, { seasonalSearchMetadata } from "../components/SeasonalSearchHub";
import ChristmasBrowse from "../components/ChristmasBrowse";
import ChristmasCityGuides from "../components/ChristmasCityGuides";
import ChristmasTickets from "../components/ChristmasTickets";
import HolidayPromoSlot from "../components/HolidayPromoSlot";
import FieldVitals from "../components/FieldVitals";
import ShareButton from "../components/ShareButton";
import PlanWithFriends from "../components/PlanWithFriends";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { christmasFeaturePickServable, christmasTicketsSchema, christmasTopPicks } from "../../lib/christmasTickets";
import { christmasPageData } from "../../lib/christmasPageData";
import { SOCIAL_AD_FEATURE_IDS, SOCIAL_AD_SCRIPT } from "../../lib/socialAdLanding.js";
import { GOOGLE_AD_SCRIPT } from "../../lib/resaleNote.js";
import CreatorVideoRail from "../components/CreatorVideoRail.js";
import VideoFacade from "../components/VideoFacade.js";
import CreatorPlaybackDetails from "../components/CreatorPlaybackDetails.js";
import CreatorVideoAction from "../components/CreatorVideoAction";
import { isEmbeddable } from "../../lib/videoEmbed";
import { seasonalCreatorVideos } from "../../lib/creatorVideos";
import { christmasBrowsePage, christmasBrowseFacets, christmasBrowsePills, parseChristmasBrowseQuery } from "../../lib/christmasBrowse";
import { christmasTopicLinks, christmasRegionLinks } from "../../lib/christmasTopicPages.js";
import { christmasSeasonOver } from "../../lib/christmasBackdrop.js";
import { NYE_HUB_PATH, nyeSeasonActive } from "../../lib/newYearsEve.js";
import NewYearsNextStrip from "../components/NewYearsNextStrip";
import { loadNyeTicketPicks } from "../../lib/nyeNextPicks.js";
import styles from "../guides/guides.module.css";

// Christmas v4 (lead packet, 2026-10-13): #1714's seasonal hub (metadata,
// sharing, nav, schema, guide sections) plus the full statewide browse,
// server rendered (first page; URL filters apply in the browser) and paged through
// /api/christmas/browse. Unconfirmed research stays out of this consumer page.
// One cached copy, refreshed in the background every 5 minutes. force-static
// keeps it cached even though its Supabase reads are live (no-store): those
// reads still run fresh on every refresh. Do NOT use fetchCache "force-cache"
// here: Next would then keep each Supabase answer forever.
export const revalidate = 300;
export const dynamic = "force-static";
const seasonal = seasonalSearchMetadata("christmas-in-florida");
// 2026-11-19 (owner, SEO): the title leads with the query people type,
// "christmas in florida", plus the year. No listing count in the title: the
// count changes daily and a cached title would go stale.
// 2026-11-25 (owner, "do it all"): Search Console showed the page only for
// "when is christmas in florida" (268 impressions, 0 clicks, Oct 27 to Nov 23)
// while Google Ads proved the searches that buy: "christmas events florida",
// "christmas in florida", "florida holiday events", "things to do christmas
// florida". The title now carries those words and fits Google's width.
// No " | Wayfind" suffix here: the searched words need the full width, and
// Google shows the site name beside the result on its own.
const title = "Christmas in Florida 2026: Events, Lights & Things to Do";
const description = "Christmas events in Florida 2026: light shows, parades, boat parades, Nutcracker ballets, zoo lights and holiday nights with verified dates and tickets.";
const ogTitle = "Christmas in Florida 2026: Events, Lights & Things to Do";
// Versioned first-party artwork keeps shared links in the page's festive theme.
const christmasShareImage = {
  url: SITE_URL + "/christmas/share-christmas-v1.png",
  alt: "Christmas in Florida by Wayfind, with colorful holiday lights, snow and a decorated tree on a burgundy background.",
};
export const metadata = {
  ...seasonal,
  title,
  description,
  alternates: { canonical: SITE_URL + "/christmas-in-florida" },
  robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1, "max-video-preview": -1 } },
  openGraph: {
    title: ogTitle,
    description,
    url: SITE_URL + "/christmas-in-florida",
    siteName: "Wayfind",
    images: [{ ...christmasShareImage, width: 1200, height: 630 }],
  },
  twitter: { ...seasonal.twitter, card: "summary_large_image", title: ogTitle, description, images: [christmasShareImage] },
};

// 2026-11-03 (owner, "Fix it") — creator videos tagged with the christmas
// season (lib/creatorTaxonomy.js). Same card and rail as the creator posts on
// /florida-events/[slug]; no new design.
const SOCIAL = { margin: "0 0 28px", padding: "16px", border: "1px solid #26303B", borderRadius: 14, background: "#111821" };
const SOCIAL_POST = { flex: "0 0 min(78vw, 300px)", maxWidth: 300, scrollSnapAlign: "start", borderRadius: 20, overflow: "hidden", border: "1px solid #65443d", background: "linear-gradient(180deg,#302021,#191415)" };
const SOCIAL_LINK = { display: "block", color: "#efd0a6", fontSize: 14, fontWeight: 800, textDecoration: "none", padding: "0 16px 18px" };

// Cover: the hand-picked poster when one exists, else our own credited photo of
// the same place (lib/creatorCovers.js), so no tile is a blank box (owner, 2026-11-18).
function ChristmasCreatorPosts({ posts: allPosts, covers = {} }) {
  // Owner 2026-11-20: every creator post plays inside Wayfind. A post Instagram
  // will not play here (it only links out) is left off the rail entirely.
  const posts = (allPosts || []).filter((post) => isEmbeddable(post.platform, post.url));
  if (!posts.length) return null;
  const coverOf = (post) => christmasCreatorPoster(post.key) || covers[post.placeId] || null;
  const details = (post) => <>
    <div style={{ padding: "18px 16px 14px" }}>
      <h3 style={{ margin: "0 0 6px", color: "#fff", fontFamily: "Georgia,serif", fontSize: 22, lineHeight: 1.25 }}>{post.name}</h3>
      <p style={{ margin: "0 0 10px", color: "#aaa3a0", fontSize: 13 }}>{post.city}</p>
      <p style={{ margin: 0, color: "#cbbab2", fontSize: 13, lineHeight: 1.5 }}>{post.creator ? `Seen by @${post.creator}. ` : ""}Open the post here to see more.</p>
    </div>
    <CreatorVideoAction platform={post.platform} url={post.url} style={SOCIAL_LINK}
      label={post.creator ? `Open @${post.creator}'s post about ${post.name} in Wayfind` : `Open the post about ${post.name} in Wayfind`} />
  </>;
  return <section id="christmas-creators" data-christmas-section="Creator posts" style={SOCIAL} aria-label="Creator posts about Christmas in Florida">
    <h2 style={{ marginTop: 0 }}>Seen from local creators</h2>
    <CreatorVideoRail label="creator posts about Christmas in Florida" hint="Swipe to see every creator post">
      {posts.map((post) => <article key={post.key + "|" + post.url} style={SOCIAL_POST}>
        {isEmbeddable(post.platform, post.url) ? <CreatorPlaybackDetails buttonStyle={{ color: "#efd0a6" }} details={details(post)}>
          <VideoFacade platform={post.platform} url={post.url}
            label={post.creator ? `@${post.creator}'s post about ${post.name}` : `Post about ${post.name}`}
            poster={coverOf(post)?.src || null} posterCredit={coverOf(post)?.credit || null} fallbackPoster={null} placeId={post.placeId || null} coverTitle={post.name} coverCity={post.city}
            coverEyebrow={post.creator ? `THE @${post.creator} EDIT` : "CREATOR POST"} fallbackLabel="Place cover shown" />
        </CreatorPlaybackDetails> : details(post)}
      </article>)}
    </CreatorVideoRail>
  </section>;
}

// One cached page for every visitor. The page reads nothing from the request:
// every ad click carries a unique ?fbclid=, and reading the URL made each
// visit a fresh server render. Shared filter links (?region=, ?category=, ...)
// still work: ChristmasBrowse applies them in the browser after load.
// The reads live in lib/christmasPageData.js (no network during next build; a
// failed background refresh throws, so the last good page keeps serving).
// Crawlable links to every Christmas overview page (owner, 2026-11-25). They
// stay in the server HTML, so Google still reads the hub and its topics as one
// set, but since 2026-11-26 (owner, mobile clutter) they sit below the event
// cards, beside the city guides, as one swipeable row instead of four stacked
// pills pushing the first card off a phone screen.
const TOPIC_WRAP = { margin: "0 0 24px" };
const TOPIC_HEAD = { margin: "0 0 10px", color: "#efd0a6", fontSize: 16, fontWeight: 800 };
const TOPIC_NAV = { display: "flex", flexWrap: "nowrap", overflowX: "auto", overscrollBehaviorX: "contain", WebkitOverflowScrolling: "touch", scrollbarWidth: "none", gap: 8, margin: 0, padding: "0 0 4px", listStyle: "none" };
const TOPIC_LINK = { display: "inline-block", whiteSpace: "nowrap", padding: "8px 13px", border: "1px solid #3a2b2c", borderRadius: 999, background: "#1b1415", color: "#efd0a6", fontSize: 14, fontWeight: 700, textDecoration: "none" };
function ChristmasTopicNav({ today }) {
  const links = christmasTopicLinks(today);
  const regions = christmasRegionLinks(today);
  if (!links.length) return null;
  return <nav aria-label="Christmas events in Florida by type" data-christmas-topic-nav style={TOPIC_WRAP}>
    <h2 style={TOPIC_HEAD}>Christmas guides</h2>
    <ul style={TOPIC_NAV}>
      {/* 2026-11-27 (owner): the itinerary builder's door from the Christmas hub, first in the row. */}
      <li style={{ flex: "0 0 auto" }}><a href="/plan-my-day" data-plan-my-day-link="" style={TOPIC_LINK}>Plan my day</a></li>
      {links.map((l) => <li key={l.href} style={{ flex: "0 0 auto" }}><a href={l.href} style={TOPIC_LINK}>{l.label}</a></li>)}
      {/* 2026-12-04 (owner): the Florida Holiday Lights Index, Wayfind's own citable light display data. */}
      <li style={{ flex: "0 0 auto" }}><a href="/reports/florida-holiday-lights-index-2026" data-lights-index-link="" style={TOPIC_LINK}>Lights Index 2026</a></li>
      {nyeSeasonActive(today) ? (
        <li style={{ flex: "0 0 auto" }}><a href={NYE_HUB_PATH} data-nye-hub-link="" style={TOPIC_LINK}>New Year&rsquo;s Eve 2026</a></li>
      ) : null}
    </ul>
    {regions.length ? <>
      {/* Region pages (SEO audit 2026-12-04): the hub links every region page, each links back. */}
      <h2 style={{ ...TOPIC_HEAD, margin: "16px 0 10px" }}>Christmas events by region</h2>
      <ul style={TOPIC_NAV} data-christmas-region-nav>
        {regions.map((l) => <li key={l.href} style={{ flex: "0 0 auto" }}><a href={l.href} style={TOPIC_LINK}>{l.label.replace(/^Christmas Events in /, "").replace(/ 2026$/, "")}</a></li>)}
      </ul>
    </> : null}
  </nav>;
}

// 2026-12-15 (SEO engine, RSI iter 1): crawlable, server rendered links to three
// December lights listings that had no static link from this hub (Search Console:
// pages 10 to 12 for "christmas lights in the acres"). Plain anchors, no client JS.
// Each one drops out of the list after its last night, so the cached page never
// points at a finished listing. Oven Park links its one canonical wf_events slug
// (tallahassee-oven-park-lights-2026 permanently redirects to it).
const LIGHTS_LINKS = [
  { href: "/florida-events/plantation-baptist-christmas-lights-acres-2026", label: "Christmas Lights in the Acres (Plantation)", note: "Dec. 16 to 23 and Dec. 26 to 27, 6 to 10 p.m.", last: "2026-12-27" },
  { href: "/florida-events/wec-winter-wonderland-2026", label: "WEC Winter Wonderland (Ocala)", note: "Bonus light nights Dec. 26 and 27, 3 to 9 p.m. (lights 5 to 9 p.m.)", last: "2026-12-27" },
  { href: "/florida-events/holiday-light-display-dorothy-b-oven-park-2026", label: "Dorothy B. Oven Park Holiday Lights (Tallahassee)", note: "Nightly through Jan. 1, weather permitting", last: "2027-01-01" },
];
function ChristmasLightsLinks({ today }) {
  const open = LIGHTS_LINKS.filter((l) => String(today || "") <= l.last);
  if (!open.length) return null;
  return <nav aria-label="Christmas light displays open in December" data-christmas-lights-links style={TOPIC_WRAP}>
    <h2 style={TOPIC_HEAD}>Christmas lights open this month</h2>
    <ul style={{ listStyle: "none", margin: 0, padding: 0, display: "grid", gap: 8 }}>
      {open.map((l) => <li key={l.href}>
        <a href={l.href} style={{ ...TOPIC_LINK, display: "block", whiteSpace: "normal", borderRadius: 14 }}>{l.label}<span style={{ display: "block", color: "#aaa3a0", fontSize: 12.5, fontWeight: 600, marginTop: 2 }}>{l.note}</span></a>
      </li>)}
    </ul>
  </nav>;
}

export default async function Page() {
  const { today, listings, first, tickets, weekend } = await christmasPageData();
  // numberOfItems counts what this list HOLDS (Google reads it that way); it
  // used to state every listing on the site while holding the first 24.
  const listItems = christmasBrowsePage(listings, parseChristmasBrowseQuery({}), today).cards.slice(0, 24).map((card, i) => ({
    "@type": "ListItem", position: i + 1, name: card.title, url: card.detailHref ? SITE_URL + card.detailHref : (card.url || undefined),
  }));
  const itemList = {
    "@context": "https://schema.org", "@type": "ItemList", name: "Christmas events in Florida, 2026 season",
    numberOfItems: listItems.length,
    itemListElement: listItems,
  };
  const ticketsSchema = christmasTicketsSchema(tickets);
  // #2419 photo picks for Facebook and Instagram visitors: the cached copy is
  // shared by everyone, so the picks are always in it and ChristmasTickets shows
  // them only when the visitor's own URL is a social ad landing (isSocialAdLanding).
  // The listing a Meta ad is about comes first, only for the visitor who
  // tapped that ad (lib/socialAdLanding.js SOCIAL_AD_FEATURES); the inline
  // script picks it before first paint.
  const featured = (await Promise.all(SOCIAL_AD_FEATURE_IDS.map((id) => christmasFeaturePickServable(listings, id, today)))).filter(Boolean);
  const tourRows = listings.filter((c) => c && c.kind === "tour" && c.tourRow).map((c) => c.tourRow);
  const topPicks = [...featured, ...christmasTopPicks(tickets, undefined, { extraRows: tourRows }).filter((r) => !featured.some((f) => f.id === r.id))];
  const nyePicks = await loadNyeTicketPicks({ today, max: 3 });
  const creatorPosts = seasonalCreatorVideos("christmas");
  const creatorCovers = await creatorCoversFor(creatorPosts.filter((p) => !christmasCreatorPoster(p.key)).map((p) => p.placeId));
  return <>
    <script dangerouslySetInnerHTML={{ __html: SOCIAL_AD_SCRIPT }} />
    <script dangerouslySetInnerHTML={{ __html: GOOGLE_AD_SCRIPT }} />
    <FieldVitals />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(ticketsSchema).replace(/</g, "\\u003c") }} />
    <ChristmasTickets model={tickets} topPicks={topPicks} share={<ShareButton url={pageShareUrl("/christmas-in-florida")} title={title} text={description} tone="dark" label="Share" />} browse={<>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(itemList).replace(/</g, "\\u003c") }} />
      {/* Plan this with friends (owner 2026-12-11): opens Group Vote. It sits
          above the listing cards and changes none of the standard pieces. */}
      <PlanWithFriends surface="christmas_in_florida" title="Going with friends? Let the group pick." sub="Pick a few Christmas spots, send one link to your group text, and everyone votes on the place and the night. Friends vote without an account." style={{ margin: "0 0 22px" }} />
      {/* New Year's Eve is next (owner 2026-12-22): Dec 20 to Dec 31 only, one
          card above the listings that changes none of the standard pieces. */}
      <NewYearsNextStrip picks={nyePicks} surface="christmas_hub_nye_next" />
      <ChristmasBrowse initial={first} facets={{ ...christmasBrowseFacets(), pills: christmasBrowsePills(listings) }} today={today} weekend={weekend} />
      <HolidayPromoSlot surface="christmas-in-florida" today={today} />
      {/* Where to stay (owner 2026-12-16): hotels and Vrbo homes for the main
          trip bases, after the listings, before the creator posts. */}
      <StayCityPicks picks={cityStayPicks({ surface: "christmas_hub_stay", today })} surface="christmas_hub_stay" homesSurface={homesSurfaceFor("christmas_hub_stay")}
        title="Where to stay for a Christmas lights trip"
        sub="Seeing the lights in another town? Pick a base and book a hotel or a whole home close to the shows." />
      <ChristmasCreatorPosts posts={creatorPosts} covers={creatorCovers} />
      <ChristmasLightsLinks today={today} />
      <ChristmasTopicNav today={today} />
      <ChristmasCityGuides today={today} />
      {/* Flying in for the holidays (owner 2026-12-16). Below the listings; changes none of the standard pieces. */}
      <AirportRides airports={MAIN_AIRPORT_CODES.map(airportByCode)} surface="christmas_airports" kicker="Flying in for Christmas?" title="Rent a car or book your airport ride" style={{ margin: "0 0 24px" }} />
      <NewsletterSignup source="christmas" theme={christmasSeasonOver(today) ? "wayfind" : "christmas"} back="/christmas-in-florida" heading={christmasSeasonOver(today) ? "Your weekend, sorted" : "Never miss a Christmas weekend"} style={{ padding: 0, margin: "0 0 24px", maxWidth: "none" }} />

    </>} />
    <SeasonalSearchHub slug="christmas-in-florida" today={today} seoOnly className={styles.page} />
  </>;
}
