// lib/creatorPages.js — SERVER-RENDERED. The indexable /creators layer (Phase 2b).
//
// WHY THIS EXISTS (owner, 2026-08-22: "i also want you to add Cindy's own place
// card on wayfind as a wayfind influence and organize all of her place cards
// there"). Until now a creator's whole body of work on Wayfind lived inside
// sheets/SocialFind.js — a client sheet, behind a tap, on a noindex surface.
// A creator could not link anyone to it, Google could not read it, and the only
// thing Wayfind could actually offer a creator in exchange for participation
// (wayfind-voice-and-creator-archetype-strategy-prompt-2026-08-04.md, §B4) did
// not exist yet. This is that page: one durable, crawlable URL per creator,
// with every place they have featured organised by city.
//
// These pages credit creators and link to their profiles. Individual source
// posts open inside Wayfind when their official embed is available.
// WHAT IT REFUSES TO DO, on purpose:
//   · No "Wayfind Creator" framing, anywhere. lib/creatorRights.js bans the
//     phrase and check-creator-rights.mjs fails the build on it — a membership
//     badge over a real person's face is Lanham Act s.43(a) false endorsement,
//     and a disclaimer elsewhere does not cure it. These pages say what is
//     true: independent creators, publicly posted, credited and linked.
//   · No VideoObject JSON-LD. It is gated behind the same owner decision
//     lib/trending.js records — a valid VideoObject needs a durable thumbnail
//     and a real uploadDate, and re-hosting a creator's frame is the one thing
//     the Hunley v. Instagram embedding defence does NOT reach.
//   · No page for a creator with a single curated spot. A one-item page is a
//     thin/doorway page; those get filtered, they do not rank, and shipping 17
//     of them to chase URL count is exactly the kind of loophole that costs a
//     domain its trust. MIN_SPOTS is the honest line.
import { SITE_URL } from "./site";
import { pageShareUrl } from "./pageShareUrl";
import ShareButton from "../app/components/ShareButton";
import { socialMeta } from "./socialMeta";
import { allCreators, PLATFORM, CREATOR_PAGE_MIN_SPOTS } from "./creatorVideos";
import { captionFor } from "./creatorCaptions";
import { creatorPostActionLabel } from "./videoEmbed";
import { summaryFor, archetypeFor } from "./creatorArchetypes";
import { AFFILIATION_DISCLOSURE, FEATURED_CREATOR_DISCLOSURE, REMOVAL_PROMPT, REMOVAL_CONTACT } from "./creatorRights";
import { FEATURED_CREATOR } from "./creatorPlatforms";
import { TRENDING } from "./trending";
import CreatorVideoAction from "../app/components/CreatorVideoAction";
import VideoFacade from "../app/components/VideoFacade";
import { creatorCoversFor } from "./creatorCovers.js";
import CreatorPlaybackDetails from "../app/components/CreatorPlaybackDetails";
import CreatorAvatar from "../app/components/CreatorAvatar";
import CreatorShareButton from "../app/components/CreatorShareButton";
import CreatorVideoRail from "../app/components/CreatorVideoRail";
import CreatorMapPanel from "../app/components/CreatorMapPanel";
import { creatorMapRows } from "./creatorPlaces";
import { styleHtml } from "./styleHtml.js";
import { fitSeoTitle } from "./seoTitleFit.js";

// A creator earns a page at three curated spots. Below that there is not enough
// unique, real content on the page to be worth a crawler's time or a reader's.
// The number itself lives in lib/creatorVideos.js so the CLIENT sheet that links
// to these pages can ask the same question without importing this module.
export const MIN_SPOTS = CREATOR_PAGE_MIN_SPOTS;

// Handles are used verbatim as the slug — they are already URL-safe in practice
// (letters, digits, "." and "_"), and a lossy slugify would break the round trip
// back to the handle the rest of the codebase keys on.
const SLUG_OK = /^[A-Za-z0-9._-]{1,40}$/;

/** Every creator with a page, richest body of work first. */
export function pagedCreators() {
  const { creators } = allCreators();
  return creators.filter((c) => c.count >= MIN_SPOTS && SLUG_OK.test(c.handle));
}

export function creatorSlugs() {
  return pagedCreators().map((c) => c.handle);
}

// Keep venue order and identity from the first curation. Multiple credited
// posts about one venue are still playable from its one card.
function venuesWithPosts(spots) {
  const venues = new Map();
  for (const spot of spots) {
    const identity = spot.placeId || spot.key;
    if (!venues.has(identity)) venues.set(identity, { ...spot, posts: [] });
    venues.get(identity).posts.push(spot);
  }
  return [...venues.values()];
}

/** One creator's page model, or null when they have no page. */
export function creatorProfile(handle) {
  const want = String(handle || "").toLowerCase();
  const c = pagedCreators().find((x) => x.handle.toLowerCase() === want);
  if (!c) return null;

  // Group by city, most-featured city first, then alphabetically. A spot whose
  // entry carries no city (a handful of older curations) lands in "More spots"
  // rather than inventing a location for it.
  const byCity = new Map();
  const noCity = [];
  for (const s of c.spots) {
    if (!s.city) { noCity.push(s); continue; }
    if (!byCity.has(s.city)) byCity.set(s.city, []);
    byCity.get(s.city).push(s);
  }
  const cities = Array.from(byCity, ([city, spots]) => ({ city, spots }))
    .sort((a, b) => b.spots.length - a.spots.length || a.city.localeCompare(b.city))
    .map(({ city, spots }) => ({ city, spots: venuesWithPosts(spots) }));

  const platform = c.spots[0] && c.spots[0].platform ? c.spots[0].platform : "tiktok";
  const role = archetypeFor(c.handle);
  return {
    handle: c.handle,
    // The curated spots themselves, in curation order. The MAP needs the
    // placeIds and it must not re-walk CURATED to get them: a second reader of
    // the same source is a second opinion waiting to happen (the page would
    // list a spot the map silently skipped, or the reverse, and neither side
    // could prove which was right).
    spots: c.spots,
    platform,
    platformLabel: (PLATFORM[platform] || PLATFORM.tiktok).label,
    platformColor: (PLATFORM[platform] || PLATFORM.tiktok).color,
    count: c.postCount,
    placeCount: new Set(c.spots.map((s) => s.placeId || s.key)).size,
    cities,
    noCity: venuesWithPosts(noCity),
    summary: summaryFor(c.handle) || "",
    roleLabel: role && role.label ? role.label : "",
    roleLine: role && role.line ? role.line : "",
    profileUrl: profileUrlFor(platform, c.handle),
  };
}

// The creator's OWN profile on their OWN platform. Constructed per platform
// from the real handle — never guessed, never a search URL dressed up as a
// profile. Mirrors sheets/SocialFind.js's profileUrlFor().
export function profileUrlFor(platform, handle) {
  const h = String(handle || "").replace(/^@+/, "");
  if (!h) return null;
  if (platform === "tiktok") return `https://www.tiktok.com/@${h}`;
  if (platform === "instagram") return `https://www.instagram.com/${h}/`;
  if (platform === "youtube") return `https://www.youtube.com/@${h}`;
  if (platform === "x") return `https://x.com/${h}`;
  return null;
}

// The city slug lib/trending.js uses, when that city has a page to cross-link.
function trendingSlugFor(city) {
  const slug = String(city || "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "");
  return slug && TRENDING[slug] ? slug : null;
}

// ── metadata ────────────────────────────────────────────────────────────────

export function creatorMetadata(handle) {
  const p = creatorProfile(handle);
  if (!p) return { title: "Not found", robots: { index: false } };
  const url = `${SITE_URL}/creators/${encodeURIComponent(p.handle)}`;
  const where = p.cities.slice(0, 2).map((g) => g.city).join(" & ");
  const firstCity = p.cities[0] ? p.cities[0].city : "";
  // No pronoun: we do not know a creator's, and "they've featured" reads oddly
  // over a named person's page. The handle carries the subject instead, which
  // also puts the query term earliest in the title while keeping <title> <=60 chars.
  const title = fitSeoTitle([
    where ? `@${p.handle} Featured Places in ${where}` : "",
    firstCity ? `@${p.handle} Featured Places in ${firstCity}` : "",
    `Places Featured by @${p.handle}`,
    `@${p.handle} Featured Places`,
  ], { budget: 50 });
  const withWhere = where
    ? `${p.placeCount} places @${p.handle} featured in ${where}, by city with hours, directions and available posts on Wayfind.`
    : "";
  const baseDesc = `${p.placeCount} places @${p.handle} featured in public posts, by city with hours, directions and available posts on Wayfind.`;
  const description = withWhere && withWhere.length <= 155 ? withWhere : baseDesc.slice(0, 155);
  return { title, description, alternates: { canonical: url }, ...socialMeta({ title, description, url, ...(p.handle === "cindy.selects" ? { image: `${SITE_URL}/api/og/rail?id=cindy&creator=1&v=23` } : {}) }) };
}

export function creatorsIndexMetadata() {
  const url = `${SITE_URL}/creators`;
  const title = "Local creators on Wayfind: the people behind the finds";
  const description = "Discover local Florida creators whose public posts feature restaurants, coffee shops and hidden gems on Wayfind, organized by city with maps.";
  return { title, description, alternates: { canonical: url }, ...socialMeta({ title, description, url }) };
}

// ── styles (inline, same dark tokens as lib/trending.js so the two indexable
//    surfaces are visibly one site rather than two) ──────────────────────────
const S = {
  wrap: { maxWidth: 780, margin: "0 auto", padding: "28px 18px 64px", color: "#F1F5F9", fontFamily: "system-ui, -apple-system, sans-serif" },
  crumb: { fontSize: 12.5, color: "#94A3B8", marginBottom: 14 },
  crumbLink: { color: "#94A3B8", textDecoration: "none" },
  hero: { display: "flex", alignItems: "center", gap: 15, marginBottom: 14 },
  ring: { flexShrink: 0, padding: 2.5, borderRadius: "50%", boxShadow: "0 6px 22px rgba(0,0,0,.45)" },
  h1: { fontSize: 27, fontWeight: 800, lineHeight: 1.12, letterSpacing: "-0.5px", margin: "0 0 4px" },
  role: { fontSize: 12, fontWeight: 800, letterSpacing: ".1em", textTransform: "uppercase", color: "#FF9B50" },
  lede: { fontSize: 14.5, color: "#CBD5E1", lineHeight: 1.55, margin: "0 0 18px", maxWidth: 640 },
  statRow: { display: "flex", flexWrap: "wrap", gap: 10, margin: "0 0 22px" },
  stat: { display: "inline-flex", alignItems: "baseline", gap: 6, padding: "7px 12px", border: "1px solid #26303B", borderRadius: 999, background: "#161B22", fontSize: 12.5, color: "#94A3B8" },
  statN: { fontSize: 15, fontWeight: 800, color: "#F8FAFC" },
  follow: { display: "inline-flex", alignItems: "center", gap: 7, padding: "9px 15px", borderRadius: 999, fontSize: 13.5, fontWeight: 800, textDecoration: "none", border: "1px solid currentColor" },
  cityH: { fontSize: 12.5, fontWeight: 800, letterSpacing: ".12em", textTransform: "uppercase", color: "#94A3B8", margin: "26px 0 10px" },
  card: { background: "#161B22", border: "1px solid #26303B", borderRadius: 16, padding: 16, marginBottom: 14 },
  place: { fontSize: 17.5, fontWeight: 800, color: "#F8FAFC", margin: "0 0 3px" },
  addr: { fontSize: 12.5, color: "#8B949E", margin: "0 0 12px" },
  link: { display: "inline-block", marginRight: 14, fontSize: 14, fontWeight: 700, color: "#F97316", textDecoration: "none" },
  disc: { fontSize: 11.5, color: "#6E7681", marginTop: 30, lineHeight: 1.5, borderTop: "1px solid #26303B", paddingTop: 16 },
};

function jsonLd(obj) {
  return <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(obj) }} />;
}

// Each card keeps a venue destination and creator credit. A verified native
// embed adds the media cover and action.
function postContent(s, covers, look, showVenue) {
  const v = s.video;
  const platform = PLATFORM[v.platform]?.label || v.platform;
  const label = `${s.name} on ${platform}`;
  const openHref = s.placeId ? `/p/${encodeURIComponent(s.placeId)}` : `/?q=${encodeURIComponent(s.name)}`;
  const actionLabel = creatorPostActionLabel(v.platform, v.url);
  const cover = (s.placeId && covers[s.placeId]) || null;
  const caption = captionFor(v);
  const details = <div className="wfcr-card-body">{showVenue ? <><h3 style={S.place}>{s.name}</h3><div style={S.addr}>{s.address || s.city}</div></> : null}
    {caption ? <p>{caption}</p> : null}
    <div className="wfcr-card-actions">
      {showVenue ? <a href={openHref}>Explore place →</a> : null}
      {actionLabel ? <CreatorVideoAction platform={v.platform} url={v.url} label={`${actionLabel}: ${label}`} />
        : <span className="wfcr-post-credit" data-creator-post-unavailable="">{platform} post unavailable in Wayfind</span>}
    </div>
  </div>;
  return actionLabel ? <CreatorPlaybackDetails details={details} buttonStyle={{ color: "#e7c899" }}>
      <VideoFacade platform={v.platform} url={v.url} label={label} coverTitle={s.name} coverCity={s.city} coverEyebrow={look.eyebrow || undefined} fallbackPoster={look.fallbackPoster === undefined ? "/cards-v8/cindy-selects-portrait-380.webp" : look.fallbackPoster} poster={cover?.src || null} posterCredit={cover?.credit || null} placeId={s.placeId || null} />
    </CreatorPlaybackDetails> : details;
}

function spotCard(venue, covers, look) {
  // Match the map: show the first playable post, keeping the original venue
  // label, address and rank. Preserve every other post and its own caption.
  const primary = venue.posts.find(({ video }) => creatorPostActionLabel(video.platform, video.url)) || venue.posts[0];
  const others = venue.posts.filter(post => post !== primary);
  return <article key={venue.placeId || venue.key} className="wfcr-card">
    {postContent({ ...venue, video: primary.video }, covers, look, true)}
    {others.length ? <details className="wfcr-more-posts">
      <summary>{others.length} more {others.length === 1 ? "post" : "posts"} from @{primary.video.creator}</summary>
      {others.map(post => <div key={post.key + post.video.url}>{postContent(post, covers, look, false)}</div>)}
    </details> : null}
  </article>;
}

// One sentence of real context under the map heading, built from the rows the
// map actually drew — never from the curated count. The two differ whenever a
// spot has no placeId yet or wf_inventory has not ingested it, and claiming
// eleven pins over a map showing nine is the exact species of small lie that
// makes a reader stop trusting the honest numbers elsewhere on the page.
export function mapIntro(profile, rows) {
  const n = (rows || []).length;
  if (!n) return "";
  const cities = Array.from(new Set((rows || []).map((r) => r && r.city).filter(Boolean)));
  const where = cities.length === 1 ? cities[0]
    : cities.length === 2 ? `${cities[0]} and ${cities[1]}`
    : cities.length > 2 ? `${cities.slice(0, -1).join(", ")} and ${cities[cities.length - 1]}`
    : "";
  const total = profile && profile.placeCount ? profile.placeCount : n;
  const gap = total > n ? ` (${total - n} more ${total - n === 1 ? "spot is" : "spots are"} listed below but not yet mapped)` : "";
  return `${n} of them are on the map${where ? `, across ${where}` : ""}${gap}.`;
}

// ASYNC ON PURPOSE (v8.94). The map's coordinates are a server-side join from
// each spot's placeId into wf_inventory (lib/creatorPlaces.js) — inventory
// Wayfind already owns, so the page costs zero metered Places calls no matter
// how often it rebuilds. It is awaited HERE rather than fetched in the client
// panel for two reasons: a creator page is a crawlable SEO surface and its
// content must exist in the HTML, and a client fetch would put a Supabase read
// on the reader's connection on every visit instead of once per revalidate.
//
// creatorMapRows() fails closed to [] — unconfigured env, a 400, a timeout —
// and CreatorMapPanel renders null on an empty list. So a database that is
// down costs the page its map and nothing else.
//
// `mapPlaces` is an INJECTION SEAM, the same one lib/landingInventory.js uses
// (`opts.inventoryRows`): pass rows and the join is skipped. It exists because
// a bare-node guard has no Supabase env, so without it the only renderable
// state is the empty one — and a test that can only ever see the empty state
// proves the map is absent, never that it is right. The route never passes it.
export async function CreatorPage({ handle, mapPlaces: injectedMapPlaces }) {
  const p = creatorProfile(handle);
  if (!p) {
    return (
      <div style={S.wrap}>
        <h1 style={S.h1}>Creator not found</h1>
        <p style={S.lede}><a href="/creators" style={S.link}>See every creator on Wayfind →</a></p>
      </div>
    );
  }
  const premium = p.handle === "cindy.selects";
  // Card look for every creator: Cindy keeps her label and portrait fallback.
  const look = premium ? {} : { eyebrow: `THE @${p.handle} EDIT`, fallbackPoster: null };
  const cards = (spots) => spots.map((s) => spotCard(s, covers, look));
  const url = `${SITE_URL}/creators/${encodeURIComponent(p.handle)}`;
  const allSpots = [...p.cities.flatMap((g) => g.spots), ...p.noCity];

  const breadcrumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Creators", item: `${SITE_URL}/creators` },
    { "@type": "ListItem", position: 3, name: `@${p.handle}`, item: url },
  ] };
  // ProfilePage + Person. `sameAs` points at the creator's real profile, which
  // is the entity link that lets a search engine connect this page to the
  // person — and it is a claim we can back, unlike any affiliation.
  const profile = { "@context": "https://schema.org", "@type": "ProfilePage", url, mainEntity: {
    "@type": "Person", alternateName: `@${p.handle}`, name: `@${p.handle}`,
    description: p.summary || `A local creator whose public posts feature ${p.placeCount} places listed on Wayfind.`,
    ...(p.profileUrl ? { sameAs: [p.profileUrl] } : {}),
  } };
  const itemList = { "@context": "https://schema.org", "@type": "ItemList", name: `Places featured by @${p.handle}`, numberOfItems: allSpots.length,
    itemListElement: allSpots.map((s, i) => ({ "@type": "ListItem", position: i + 1, item: {
      "@type": "LocalBusiness", name: s.name, ...(s.address ? { address: s.address } : {}),
    } })) };

  const others = pagedCreators().filter((c) => c.handle !== p.handle).slice(0, 6);
  const [mapPlaces, covers] = await Promise.all([
    Array.isArray(injectedMapPlaces) ? injectedMapPlaces : creatorMapRows(p.spots),
    creatorCoversFor(allSpots.map((s) => s.placeId)),
  ]);

  return (
    <div className={premium ? "wfcr-page" : undefined} style={{ ...S.wrap, ...(premium ? { maxWidth: 1180 } : {}) }}>
      <style dangerouslySetInnerHTML={styleHtml(premium ? CREATOR_PREMIUM_CSS : CREATOR_CARD_CSS)} />
      {jsonLd(breadcrumb)}
      {jsonLd(profile)}
      {jsonLd(itemList)}
      {premium ? <div className="wfcr-topbar"><a href="/">← Back to Wayfind</a><span>CINDY SELECTS</span><a href="#cindy-films">The places ↓</a></div> : null}
      <nav style={S.crumb}><a href="/" style={S.crumbLink}>Wayfind</a> › <a href="/creators" style={S.crumbLink}>Creators</a> › @{p.handle}</nav>

      {premium ? <div className="wfcr-hero"><img src="/cards-v8/cindy-selects-portrait-760.jpg" alt="Cindy enjoying coffee at a colorful café" width="760" height="1350" fetchpriority="high" /><div><span className="wfcr-eyebrow">THE CINDY SELECTS EDIT</span><h2>Good coffee.<br />Beautiful places.<br /><em>Your next little escape.</em></h2><p>A personal collection of cafés, bites and places worth slowing down for.</p><a href="#cindy-films">Explore the collection ↓</a></div></div> : null}
      <div className={premium ? "wfcr-profile" : undefined} style={S.hero}>
        <span style={{ ...S.ring, background: `linear-gradient(150deg, ${p.platformColor}, rgba(255,255,255,.28) 58%, ${p.platformColor})` }}>
          {premium ? <img src="/cards-v8/cindy-selects-portrait-380.webp" alt="Cindy Selects" width="72" height="72" style={{ borderRadius: "50%", objectFit: "cover", objectPosition: "50% 32%" }} /> : <CreatorAvatar handle={p.handle} platform={p.platform} size={72} color={p.platformColor} />}
        </span>
        <div style={{ minWidth: 0 }}>
          {p.roleLabel ? <div style={S.role}>{p.roleLabel}</div> : null}
          <h1 style={S.h1}>@{p.handle}</h1>
          {p.roleLine ? <div style={{ fontSize: 13.5, color: "#94A3B8" }}>{p.roleLine}</div> : null}
        </div>
      </div>

      <p style={S.lede}>
        {premium ? "Explore Cindy’s picks by city, from Bradenton and Parrish to Sarasota and Orlando. Open available posts in Wayfind and save your next stop." : <>{p.summary ? p.summary + " " : ""} Explore places @{p.handle} has featured, organised by city. Find hours, directions and nearby picks, and open available posts in Wayfind.</>}
      </p>

      <div style={S.statRow}>
        <span style={S.stat}><span style={S.statN}>{p.placeCount}</span> places featured</span>
        <span style={S.stat}><span style={S.statN}>{p.cities.length}</span> {p.cities.length === 1 ? "city" : "cities"}</span>
        <span style={S.stat}><span style={S.statN}>{p.count}</span> {p.count === 1 ? "post" : "posts"}</span>
      </div>

      {/* Follow HER, then share the page. Both on one row because they are the
          two things this page exists to cause, and burying the share control at
          the bottom is how a page a creator was asked to post never gets
          posted. */}
      <p style={{ margin: "0 0 6px", display: "flex", flexWrap: "wrap", alignItems: "center", gap: 10 }}>
        {p.profileUrl ? (
          /* Followed, on purpose. See the file header. */
          <a href={p.profileUrl} target="_blank" rel="noopener" style={{ ...S.follow, color: premium ? "#e7c899" : p.platformColor }}>
            Follow @{p.handle} on {p.platformLabel} ↗
          </a>
        ) : null}
        <CreatorShareButton handle={p.handle} title={`Every place @${p.handle} has featured, on Wayfind`} />
      </p>

      <CreatorMapPanel handle={p.handle} places={mapPlaces} intro={mapIntro(p, mapPlaces)} />

      <div id="cindy-films" />
      {p.cities.map((g) => {
        const t = trendingSlugFor(g.city);
        return (
          <section key={g.city}>
            <h2 style={S.cityH}>{g.city} — {g.spots.length} {g.spots.length === 1 ? "spot" : "spots"}</h2>
            <CreatorVideoRail label={`${g.city} posts`}>{cards(g.spots)}</CreatorVideoRail>
            {t ? <p style={{ margin: "0 0 6px" }}><a href={`/trending/${t}`} style={S.link}>Everything trending in {g.city} →</a></p> : null}
          </section>
        );
      })}

      {p.noCity.length ? (
        <section>
          <h2 style={S.cityH}>More spots</h2>
          <CreatorVideoRail label="More posts">{cards(p.noCity)}</CreatorVideoRail>
        </section>
      ) : null}

      {others.length ? (
        <div style={{ marginTop: 26 }}>
          <div style={{ fontSize: 13, fontWeight: 800, color: "#94A3B8", marginBottom: 8 }}>Other creators on Wayfind</div>
          {others.map((c) => (<a key={c.handle} href={`/creators/${encodeURIComponent(c.handle)}`} style={S.link}>@{c.handle} →</a>))}
        </div>
      ) : null}

      <p style={S.disc}>
        {p.handle === FEATURED_CREATOR ? FEATURED_CREATOR_DISCLOSURE : AFFILIATION_DISCLOSURE} {REMOVAL_PROMPT} <a href={`mailto:${REMOVAL_CONTACT}`} style={{ color: "#8B949E" }}>{REMOVAL_CONTACT}</a>
      </p>
    </div>
  );
}

export function CreatorsIndexPage() {
  const creators = pagedCreators();
  const url = `${SITE_URL}/creators`;
  const breadcrumb = { "@context": "https://schema.org", "@type": "BreadcrumbList", itemListElement: [
    { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
    { "@type": "ListItem", position: 2, name: "Creators", item: url },
  ] };
  const itemList = { "@context": "https://schema.org", "@type": "ItemList", name: "Local creators on Wayfind", url, numberOfItems: creators.length,
    itemListElement: creators.map((c, i) => ({ "@type": "ListItem", position: i + 1, name: `@${c.handle}`, url: `${SITE_URL}/creators/${encodeURIComponent(c.handle)}` })) };
  const collection = { "@context": "https://schema.org", "@type": "CollectionPage", name: "Local creators on Wayfind", url, description: creatorsIndexMetadata().description, mainEntity: itemList };
  return (
    <div style={S.wrap}>
      {jsonLd(breadcrumb)}
      {jsonLd(collection)}
      <nav style={S.crumb}><a href="/" style={S.crumbLink}>Wayfind</a> › Creators</nav>
      <h1 style={S.h1}>The local creators behind the finds</h1>
      <p style={S.lede}>
        Explore the places featured in local creators’ public posts. Find each venue on Wayfind and open posts that are available here.
      </p>
      <div style={{ margin: "0 0 18px" }}>
        <ShareButton url={pageShareUrl("/creators")} title="The local creators behind the finds"
          text="The local creators behind the places on Wayfind, and what each one has featured."
          label="Share" tone="dark" event="page_share" meta={{ surface: "creators_index", placement: "header" }} />
      </div>
      {creators.map((c) => {
        const prof = creatorProfile(c.handle);
        if (!prof) return null;
        const where = prof.cities.slice(0, 3).map((g) => g.city).join(" · ");
        return (
          <a key={c.handle} href={`/creators/${encodeURIComponent(c.handle)}`} style={{ ...S.card, display: "flex", alignItems: "center", gap: 14, textDecoration: "none" }}>
            <span style={{ ...S.ring, background: `linear-gradient(150deg, ${prof.platformColor}, rgba(255,255,255,.28) 58%, ${prof.platformColor})` }}>
              <CreatorAvatar handle={c.handle} platform={prof.platform} size={46} color={prof.platformColor} />
            </span>
            <span style={{ minWidth: 0 }}>
              <span style={{ ...S.place, display: "block" }}>@{c.handle}</span>
              <span style={{ ...S.addr, display: "block", margin: 0 }}>{prof.placeCount} places{where ? ` · ${where}` : ""} →</span>
            </span>
          </a>
        );
      })}
      <nav aria-label="More Florida hubs" data-creators-hub-links="" style={{ marginTop: 22 }}>
        <div style={{ fontSize: 13, fontWeight: 800, color: "#94A3B8", marginBottom: 8 }}>Explore more Florida hubs</div>
        <a href="/trending" style={S.link}>Trending places →</a>
        <a href="/grand-openings" style={S.link}>Florida grand openings →</a>
        <a href="/why-locals-go" style={S.link}>Why locals go →</a>
        <a href="/places" style={S.link}>Florida places directory →</a>
        <a href="/florida/this-weekend" style={S.link}>This weekend in Florida →</a>
        <a href="/compare" style={S.link}>Florida showdowns →</a>
      </nav>
      <p style={S.disc}>{AFFILIATION_DISCLOSURE} {FEATURED_CREATOR_DISCLOSURE} {REMOVAL_PROMPT} <a href={`mailto:${REMOVAL_CONTACT}`} style={{ color: "#8B949E" }}>{REMOVAL_CONTACT}</a></p>
    </div>
  );
}

// The creator video card, shared by EVERY creator page (Cindy's page adds its
// own hero and topbar on top in CREATOR_PREMIUM_CSS).
const CREATOR_CARD_CSS = `
.wfcr-card{flex:0 0 272px;scroll-snap-align:start;border-radius:20px;overflow:hidden;background:linear-gradient(145deg,#2e2020,#171314);border:1px solid #503734;box-sizing:border-box}
.wfcr-more-posts>summary{padding:12px 16px;cursor:pointer;color:#efcfaa;font-size:13px}.wfcr-card-body{padding:16px}.wfcr-card-body h3{font-family:Georgia,serif;font-weight:400!important;font-size:21px!important}.wfcr-card-body>p{display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden;font-size:12px;line-height:1.5;color:#c9b9af;margin:10px 0 14px}
.wfcr-card-actions{display:flex;flex-wrap:wrap;gap:8px 12px;align-items:center;justify-content:space-between}.wfcr-card-actions a,.wfcr-card-actions button{color:#efcfaa;font-size:11px;font-weight:700;text-decoration:none}.wfcr-card-actions button{color:#c3aaa2}.wfcr-post-credit{color:#c3aaa2;font-size:11px;line-height:1.35}
.wfcr-card a:focus-visible,.wfcr-card button:focus-visible{outline:3px solid #eed4a6;outline-offset:4px}
@media(max-width:640px){.wfcr-card{flex-basis:82vw;max-width:300px}}
`;
const CREATOR_PREMIUM_CSS = CREATOR_CARD_CSS + `
.wfcr-hero{position:relative;display:grid;grid-template-columns:1fr 1fr;min-height:420px;border-radius:28px;overflow:hidden;background:#291b1a;margin-bottom:22px;border:1px solid #583a35}
.wfcr-hero>img{width:52%;height:100%;position:absolute;inset:0;object-fit:cover;object-position:50% 30%}
.wfcr-hero>div{position:relative;grid-column:2;padding:36px 36px;background:linear-gradient(90deg,rgba(48,23,25,.85),#301719 12%);display:flex;flex-direction:column;justify-content:center}
.wfcr-eyebrow{font-size:11px;font-weight:800;letter-spacing:.2em;color:#eed4a6}
.wfcr-hero h2{font-family:Georgia,serif;font-size:clamp(32px,4vw,50px);font-weight:400;line-height:1.06;letter-spacing:-.04em;margin:24px 0;color:#fff9ed}
.wfcr-hero em{color:#e7c899}.wfcr-hero p{max-width:300px;line-height:1.6;color:#e5e1d9;font-size:14px}
.wfcr-hero a{align-self:flex-start;border-radius:999px;padding:13px 20px;background:#f0dcba;color:#301719;text-decoration:none;font-size:13px;font-weight:800;margin-top:16px}
.wfcr-topbar{display:flex;align-items:center;justify-content:space-between;gap:12px;margin-bottom:18px}.wfcr-topbar a{color:#f0dcba;text-decoration:none;font-size:13px;font-weight:700;padding:10px 0}.wfcr-topbar span{font-size:10px;letter-spacing:.2em;color:#bca399}.wfcr-profile{margin-top:8px}
.wfcr-page .wfcm-side{background:#21191a;border-color:#503734}.wfcr-page .wfcm-row[aria-pressed="true"]{background:#4a282c;border-color:#916153;color:#f0dcba}
.wfcr-page a:focus-visible,.wfcr-page button:focus-visible{outline:3px solid #eed4a6;outline-offset:4px}
@media(max-width:640px){.wfcr-hero{min-height:480px;display:flex;align-items:flex-end;border-radius:22px}.wfcr-hero>img{width:100%;object-position:40% 35%}.wfcr-hero>div{width:100%;padding:100px 24px 24px;background:linear-gradient(0deg,rgba(40,17,20,.98),rgba(40,17,20,.72) 68%,transparent)}.wfcr-hero h2{font-size:38px;margin:14px 0}.wfcr-hero p{margin:0}}
`;
