// lib/trending.js — SERVER-ONLY. The indexable /trending/[city] pages (Phase 2a).
//
// These are Wayfind's real SEO surface for creator videos: unique, crawlable
// city pages that aggregate places featured by creators, with an in-app media
// action for supported posts. Emits ItemList + BreadcrumbList JSON-LD.
// VideoObject is deferred to Phase 2b (it needs a durable, self-hosted thumbnail
// + a real uploadDate; a signed/expiring oEmbed thumbnail would be invalid schema).
//
// This module holds the place BLURBS + addresses on purpose (not creatorVideos.js),
// so that client-bundled Phase-1 code never ships this copy. Blurbs are ALWAYS
// Wayfind's own words; where we lack grounded facts we stay honest and lean on the
// creator feature rather than fabricate specifics.
import { grokBuzzEnabled } from "./grokBuzz.js";
import { SITE_URL } from "./site";
import { fitSeoTitle } from "./seoTitleFit.js";
import { placePostalAddress } from "./placeSchema.js";
import { LANDING_CITIES } from "./landingCities.js";
import { pageShareUrl } from "./pageShareUrl";
import ShareButton from "../app/components/ShareButton";
import { socialMeta } from "./socialMeta";
import { videosByKey, placeIdByKey, PLATFORM } from "./creatorVideos";
import { creatorCoversFor } from "./creatorCovers.js";
import { isEmbeddable } from "./videoEmbed";
import CreatorVideoAction from "../app/components/CreatorVideoAction";
import VideoFacade from "../app/components/VideoFacade";
import CreatorPlaybackDetails from "../app/components/CreatorPlaybackDetails";

export const TRENDING = {
  bradenton: {
    name: "Bradenton",
    state: "FL",
    places: [
      {
        key: "spinning-coffee-bradenton",
        title: "Spinning Coffee",
        address: "515 36th St W, Bradenton, FL 34205",
        blurb:
          "A locally loved coffee stop in west Bradenton, currently making the rounds on TikTok. Creator @cindy.selects featured this stop. Explore its hours, directions and nearby picks.",
      },
    ],
  },
  "fort-lauderdale": {
    name: "Fort Lauderdale",
    state: "FL",
    places: [
      {
        key: "mai-kai-fort-lauderdale",
        title: "Mai-Kai Restaurant & Polynesian Show",
        address: "3599 N Federal Hwy, Fort Lauderdale, FL 33308",
        blurb:
          "A Fort Lauderdale institution since 1956, Mai-Kai pairs a Polynesian dinner show with tiki cocktails in a genuine landmark setting. Reservations are required and there's a per-guest entrée minimum, so plan it as a full night out rather than a quick stop.",
      },
    ],
  },
};

export function trendingCitySlugs() {
  return Object.keys(TRENDING);
}

export function trendingMetadata(slug) {
  const c = TRENDING[slug];
  if (!c) return { title: "Not found", robots: { index: false } };
  const url = `${SITE_URL}/trending/${slug}`;
  const title = fitSeoTitle([
    `Trending & TikTok Spots in ${c.name}, ${c.state}`,
    `Trending Spots in ${c.name}, ${c.state}`,
    `${c.name}, ${c.state} Trending Spots`,
  ], { budget: 50 });
  const description = `Real places in ${c.name}, ${c.state} featured by local creators. Explore hours, directions and nearby picks, and open available creator posts in Wayfind.`;
  return { title, description, alternates: { canonical: url }, ...socialMeta({ title, description, url }) };
}

export function trendingIndexMetadata() {
  const url = `${SITE_URL}/trending`;
  const title = "Trending & TikTok Places in Florida | Wayfind";
  const description = "Real, worth-your-time places that are trending on TikTok and social, organized by city. Explore places and open available creator posts in Wayfind.";
  return { title, description, alternates: { canonical: url }, ...socialMeta({ title, description, url }) };
}

// ── styles (inline, dark theme tokens) ──────────────────────────────────────
const S = {
  wrap: { maxWidth: 760, margin: "0 auto", padding: "28px 18px 64px", color: "#F1F5F9", fontFamily: "system-ui, -apple-system, sans-serif" },
  crumb: { fontSize: 12.5, color: "#94A3B8", marginBottom: 14 },
  crumbLink: { color: "#94A3B8", textDecoration: "none" },
  h1: { fontSize: 27, fontWeight: 800, lineHeight: 1.15, letterSpacing: "-0.5px", margin: "0 0 8px" },
  lede: { fontSize: 14.5, color: "#CBD5E1", lineHeight: 1.55, margin: "0 0 26px", maxWidth: 620 },
  card: { background: "#161B22", border: "1px solid #26303B", borderRadius: 16, padding: 16, marginBottom: 18 },
  place: { fontSize: 18, fontWeight: 800, color: "#F8FAFC", margin: "0 0 3px" },
  addr: { fontSize: 12.5, color: "#8B949E", margin: "0 0 10px" },
  blurb: { fontSize: 14, color: "#CBD5E1", lineHeight: 1.55, margin: "0 0 14px" },
  credit: { display: "inline-flex", alignItems: "center", gap: 6, fontSize: 13, fontWeight: 800, textDecoration: "none", marginTop: 12 },
  open: { display: "inline-block", marginTop: 12, marginLeft: 14, fontSize: 13, fontWeight: 700, color: "#F97316", textDecoration: "none" },
  cityLink: { display: "inline-block", marginRight: 14, fontSize: 14, fontWeight: 700, color: "#F97316", textDecoration: "none" },
  disc: { fontSize: 11.5, color: "#6E7681", marginTop: 30, lineHeight: 1.5, borderTop: "1px solid #26303B", paddingTop: 16 },
};

function jsonLd(obj) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(obj) }} />;
}

function placeCard(p, covers = {}, cityName = null) {
  const vids = videosByKey(p.key);
  const placeId = placeIdByKey(p.key);
  const cover = (placeId && covers[placeId]) || null;
  const openHref = placeId ? "/p/" + encodeURIComponent(placeId) : "/?q=" + encodeURIComponent(p.title);
  const posts = vids.map((post) => ({ post, embeddable: isEmbeddable(post.platform, post.url) }));
  const available = posts.filter(({ embeddable }) => embeddable);
  const details = <>
    <h2 style={S.place}>{p.title}</h2>
    <div style={S.addr}>{p.address}</div>
    <p style={S.blurb}>{p.blurb}</p>
    {posts.map(({ post: v, embeddable }, i) => {
      const pl = PLATFORM[v.platform] || {};
      const label = `${p.title} on ${pl.label || v.platform}`;
      return <div key={i}>
        {embeddable ? <CreatorVideoAction platform={v.platform} url={v.url} label={`Open ${label} in Wayfind`} style={{ ...S.credit, color: pl.color || "#F97316" }} />
          : <span data-creator-post-unavailable="" style={S.credit}>{v.creator ? "@" + v.creator + " · " : ""}{pl.label || v.platform} post unavailable in Wayfind</span>}
      </div>;
    })}
    <a href={openHref} style={S.open}>Open in Wayfind →</a>
  </>;
  return (
    <div key={p.key} style={S.card}>
      {available.length ? <CreatorPlaybackDetails details={details} contentStyle={{ paddingTop: 12 }}>
        {available.map(({ post: v }, i) => {
          const pl = PLATFORM[v.platform] || {};
          // The creator card look (owner 2026-11-19): place cover, "THE @handle EDIT", city, serif name.
          return <VideoFacade key={i} platform={v.platform} url={v.url} label={`${p.title} on ${pl.label || v.platform}`} poster={cover ? cover.src : null} posterCredit={cover ? cover.credit : null} placeId={placeId}
            coverTitle={p.title} coverCity={cityName} coverEyebrow={v.creator ? `THE @${v.creator} EDIT` : "CREATOR POST"} fallbackLabel="Place cover shown" />;
        })}
      </CreatorPlaybackDetails> : details}
    </div>
  );
}

export async function TrendingCityPage({ slug }) {
  const c = TRENDING[slug];
  if (!c) return <div style={S.wrap}><h1 style={S.h1}>City not found</h1><p style={S.lede}><a href="/trending" style={S.cityLink}>See all trending cities →</a></p></div>;
  const url = `${SITE_URL}/trending/${slug}`;
  const others = trendingCitySlugs().filter((s) => s !== slug);
  const covers = await creatorCoversFor(c.places.map((p) => placeIdByKey(p.key)));
  const breadcrumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Trending", item: `${SITE_URL}/trending` },
    { "@type": "ListItem", position: 3, name: `${c.name}, ${c.state}`, item: url },
  ] };
  const itemList = { "@context": "https://schema.org", "@type": "ItemList", name: `Trending places in ${c.name}, ${c.state}`, url, numberOfItems: c.places.length,
    itemListElement: c.places.map((p, i) => ({ "@type": "ListItem", position: i + 1, item: { "@type": "LocalBusiness", name: p.title, address: placePostalAddress({ address: p.address }) } })) };
  const hasCityHub = !!LANDING_CITIES[slug];
  return (
    <div style={S.wrap}>
      {jsonLd(breadcrumb)}
      {jsonLd(itemList)}
      <nav style={S.crumb}><a href="/" style={S.crumbLink}>Wayfind</a> › <a href="/trending" style={S.crumbLink}>Trending</a> › {c.name}</nav>
      <h1 style={S.h1}>Trending &amp; TikTok-Famous Spots in {c.name}, {c.state}</h1>
      <p style={S.lede}>Real places in {c.name} that are getting attention on TikTok and social right now. Explore hours, directions and nearby picks, and open creator posts when available.</p>
      <div style={{ margin: "0 0 18px" }}>
        <ShareButton url={pageShareUrl("/trending/" + slug)} title={`Trending spots in ${c.name}, ${c.state}`}
          text={`The places in ${c.name} trending on TikTok right now, with an honest take on each. On Wayfind.`}
          label="Share" tone="dark" event="page_share" meta={{ surface: "trending_city", city: slug, placement: "header" }} />
      </div>
      {c.places.map((p) => placeCard(p, covers, c.name))}
      {others.length > 0 && (
        <div style={{ marginTop: 8 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#94A3B8", marginBottom: 8 }}>Trending in other cities</div>
          {others.map((s) => (<a key={s} href={`/trending/${s}`} style={S.cityLink}>{TRENDING[s].name} →</a>))}
        </div>
      )}
      <nav aria-label="More Florida guides" data-trending-city-links="" style={{ marginTop: 18 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#94A3B8", marginBottom: 8 }}>Explore more in {c.name} and Florida</div>
        {hasCityHub ? (
          <>
            <a href={`/things-to-do/${slug}`} style={S.cityLink}>Things to do in {c.name} →</a>
            <a href={`/restaurants/${slug}`} style={S.cityLink}>Restaurants in {c.name} →</a>
          </>
        ) : null}
        <a href="/creators" style={S.cityLink}>Local creators →</a>
        <a href="/grand-openings" style={S.cityLink}>Florida grand openings →</a>
        <a href="/why-locals-go" style={S.cityLink}>Why locals go →</a>
        <a href="/florida/this-weekend" style={S.cityLink}>This weekend in Florida →</a>
      </nav>
      <p style={S.disc}>Wayfind is an independent guide, not affiliated with the venues or creators listed. Available creator posts use official embeds. Place descriptions are Wayfind's own.</p>
    </div>
  );
}

export function TrendingIndexPage() {
  const slugs = trendingCitySlugs();
  const url = `${SITE_URL}/trending`;
  const breadcrumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Trending", item: url },
  ] };
  const itemList = { "@context": "https://schema.org", "@type": "ItemList", name: "Trending places by city", url, numberOfItems: slugs.length,
    itemListElement: slugs.map((s, i) => ({ "@type": "ListItem", position: i + 1, name: `${TRENDING[s].name}, ${TRENDING[s].state}`, url: `${SITE_URL}/trending/${s}` })) };
  const collection = { "@context": "https://schema.org", "@type": "CollectionPage", name: "Trending & TikTok Places in Florida", url, description: trendingIndexMetadata().description, mainEntity: itemList };
  return (
    <div style={S.wrap}>
      {jsonLd(breadcrumb)}
      {jsonLd(collection)}
      <nav style={S.crumb}><a href="/" style={S.crumbLink}>Wayfind</a> › Trending</nav>
      <h1 style={S.h1}>Trending &amp; TikTok-Famous Places</h1>
      <p style={S.lede}>Worth-your-time places that are trending on TikTok and social, organized by city. Explore the places and open creator posts when available.</p>
      {grokBuzzEnabled() && <p><a href="/buzzing" style={S.cityLink}>Grok’s Florida picks on X →</a></p>}
      <div style={{ margin: "0 0 18px" }}>
        <ShareButton url={pageShareUrl("/trending")} title="Trending and TikTok-famous places"
          text="Places trending on TikTok across Florida, with an honest take on each. On Wayfind."
          label="Share" tone="dark" event="page_share" meta={{ surface: "trending_index", placement: "header" }} />
      </div>
      {slugs.map((s) => (
        <a key={s} href={`/trending/${s}`} style={{ ...S.card, display: "block", textDecoration: "none" }}>
          <div style={S.place}>{TRENDING[s].name}, {TRENDING[s].state}</div>
          <div style={S.addr}>{TRENDING[s].places.length} trending {TRENDING[s].places.length === 1 ? "place" : "places"} →</div>
        </a>
      ))}
      <nav aria-label="More Florida hubs" data-trending-hub-links="" style={{ marginTop: 18 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#94A3B8", marginBottom: 8 }}>Explore more Florida hubs</div>
        <a href="/creators" style={S.cityLink}>Local creators →</a>
        <a href="/grand-openings" style={S.cityLink}>Florida grand openings →</a>
        <a href="/why-locals-go" style={S.cityLink}>Why locals go →</a>
        <a href="/florida/this-weekend" style={S.cityLink}>This weekend in Florida →</a>
        <a href="/compare" style={S.cityLink}>Florida showdowns →</a>
        <a href="/places" style={S.cityLink}>Florida places directory →</a>
      </nav>
      <p style={S.disc}>Wayfind is an independent guide, not affiliated with the venues or creators listed.</p>
    </div>
  );
}
