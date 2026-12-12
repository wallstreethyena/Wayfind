import ReturnToWayfind from "../components/ReturnToWayfind";
import SeasonalSearchNav from "../components/SeasonalSearchNav";
import ShareButton from "../components/ShareButton";
// v4.18 — Guides hub. A browsable index so humans and crawlers reach every
// guide from one internally linked page, strengthening the authority flow.
import { GUIDES } from "../../lib/guides";
import { FLORIDA_CITY_GUIDES } from "../../lib/guidesCoverage2026";
import { guideHero } from "../../lib/guideHero";
import { guideRegions } from "../../lib/guideIndex";
import { currentGuides, pastGuides } from "../../lib/guideLifecycle";
import { STANDALONE_GUIDE_INDEX } from "../../lib/guideDedicatedRoutes";
import styles from "./guides.module.css";
import { SITE_URL } from "../../lib/site";
import { pageShareUrl } from "../../lib/pageShareUrl";
import { experienceGoUrl } from "../../lib/affiliates";
import HubConversion from "../components/HubConversion";
import GuideFigure from "../components/GuideFigure";
import { listLocalGuides } from "../../lib/localGuides.js";
import { isSeoRedirectedPath, seoRedirectDestination } from "../../lib/seoRedirects.js";
import PhotoCreditLink from "../components/PhotoCreditLink";

// Re-evaluate hourly so a dated guide leaves the hub the morning after its
// last day (lib/guideLifecycle.js) instead of waiting for the next deploy.
export const revalidate = 3600;

const _ogGuides = SITE_URL + "/api/og?t=" + encodeURIComponent("Florida travel guides, written by a local");
const GUIDES_TITLE = "Florida Travel Guides: Local Picks & Plans | Wayfind";
const GUIDES_DESCRIPTION = "Honest, local-written Florida guides for Sarasota, Tampa Bay, Orlando, Miami and Crystal River: beaches, restaurants, parks, and day trips.";
export const metadata = {
  title: GUIDES_TITLE,
  description: GUIDES_DESCRIPTION,
  openGraph: { type: "website", title: "Florida Travel Guides: Local Picks & Plans", description: GUIDES_DESCRIPTION, url: SITE_URL + "/guides", siteName: "Wayfind", images: [{ url: _ogGuides, width: 1200, height: 630 }] },
  twitter: { card: "summary_large_image", title: "Florida Travel Guides: Local Picks & Plans", images: [_ogGuides] },
  alternates: { canonical: SITE_URL + "/guides" },
};

const S = {
  page: { maxWidth: 760, margin: "0 auto", padding: "28px 18px 60px", background: "#0D1117", color: "#E6EDF3", fontFamily: "var(--wf-sans)", lineHeight: 1.6 },
  kicker: { fontSize: 12, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#FF8A3D" },
  h1: { fontSize: 30, lineHeight: 1.2, margin: "10px 0 8px", fontWeight: 800, color: "#FFFFFF" },
  sub: { fontSize: 16, color: "#8B949E", marginBottom: 24 },
  region: { fontSize: 13, fontWeight: 800, letterSpacing: 1, textTransform: "uppercase", color: "#8ED6C4", margin: "26px 0 10px" },
  card: { display: "block", padding: "14px 16px", borderRadius: 14, background: "#161B22", border: "1px solid #21262D", marginBottom: 10, textDecoration: "none" },
  t: { fontSize: 16.5, fontWeight: 800, color: "#FFFFFF", margin: 0 },
  d: { fontSize: 13.5, color: "#8B949E", margin: "3px 0 0" },
  foot: { fontSize: 15, color: "#C9D1D9", marginTop: 30 },
  link: { color: "#FF8A3D", textDecoration: "none", fontWeight: 700 },
};

export default function GuidesHub() {
  // Current guides only. Anything that already happened lives on /guides/past
  // (owner, 2026-09-23); its article URL is untouched.
  const regions = guideRegions(currentGuides(GUIDES))
    .map((group) => ({ ...group, guides: group.guides.filter((g) => !isSeoRedirectedPath("/guides/" + g.slug)) }))
    .filter((group) => group.guides.length > 0);
  const visibleGuides = regions.flatMap((group) => group.guides);
  const guidesSchema = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "CollectionPage",
        "@id": SITE_URL + "/guides",
        url: SITE_URL + "/guides",
        name: "Florida Travel Guides: Local Picks & Plans",
        description: GUIDES_DESCRIPTION,
        mainEntity: {
          "@type": "ItemList",
          url: SITE_URL + "/guides",
          numberOfItems: visibleGuides.length,
          itemListElement: visibleGuides.map((g, idx) => ({
            "@type": "ListItem",
            position: idx + 1,
            name: g.title,
            url: `${SITE_URL}/guides/${g.slug}`,
          })),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          { "@type": "ListItem", position: 1, name: "Wayfind", item: SITE_URL },
          { "@type": "ListItem", position: 2, name: "Florida Travel Guides", item: SITE_URL + "/guides" },
        ],
      },
    ],
  };
  const localGuides = listLocalGuides();
  const standalonePast = STANDALONE_GUIDE_INDEX.filter(({ slug }) => !GUIDES[slug]);
  const pastCount = pastGuides(GUIDES).length;
  return (
    <div className={styles.page}>
      <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(guidesSchema).replace(/</g, "\\u003c") }} />
      {/* v8.22 (owner, live /guides: "there is nothing on this page that makes
          it easy to go back to the main page"). This hub renders OUTSIDE the
          app shell — no nav, no logo — so a reader who landed here from search
          or a card had no visible door home. Same chip language the app's
          standalone screens use. */}
      <ReturnToWayfind style={{ display: "inline-flex", alignItems: "center", gap: 6, padding: "8px 14px", borderRadius: 999, background: "#161B22", border: "1px solid #21262D", color: "#FF8A3D", fontSize: 13.5, fontWeight: 800, textDecoration: "none", marginBottom: 18 }} />
      <header className={styles.header}>
        <p className={styles.eyebrow}>The Wayfind journal</p>
        <h1>Florida guides. <br />Better days out.</h1>
        <p className={styles.lead}>Florida travel guides for the way you want to spend your day. Find a beach, compare a night out, or plan a weekend around something worth going to.</p>
        <div style={{ margin: "0 0 18px" }}>
          <ShareButton
            url={pageShareUrl("/guides")}
            title="Florida guides from Wayfind"
            text="Florida guides for better days out: beaches, nights out and weekends worth planning. On Wayfind."
            label="Share"
            tone="dark"
            event="page_share"
            meta={{ surface: "guides_index", placement: "header" }}
          />
        </div>
        <p className={styles.description}>Want fresh stories and local finds? <a style={S.link} href="https://blog.gowayfind.com/">Read the Wayfind Blog</a>.</p>
        <nav className={styles.regions} aria-label="Browse guides by destination">
          {regions.map(({ region }, i) => <a key={region} href={"#destination-" + i}>{region}</a>)}
        </nav>
      </header>
      <section className={styles.section} aria-labelledby="seasonal-guide-title">
        <div className={styles.sectionHead}><h2 id="seasonal-guide-title">Florida by season</h2></div>
        <SeasonalSearchNav />
      </section>
      <section className={styles.section} aria-labelledby="city-guide-title">
        <div className={styles.sectionHead}><h2 id="city-guide-title">Start with your city</h2></div>
        <nav className={styles.regions} aria-label="Guides for every Florida coverage area">
          {Object.entries(FLORIDA_CITY_GUIDES).map(([city, slug]) => {
            const rawHref = "/guides/" + slug;
            const href = seoRedirectDestination(rawHref) || rawHref;
            return <a key={city} href={href}>{city.split("-").map((word) => word[0].toUpperCase() + word.slice(1)).join(" ")}</a>;
          })}
        </nav>
      </section>
      {localGuides.length > 0 ? (
        <section className={styles.section} aria-labelledby="local-guide-title">
          <div className={styles.sectionHead}><h2 id="local-guide-title">Neighborhood guides</h2></div>
          <nav className={styles.regions} aria-label="Browse neighborhood guides">
            {localGuides.map((guide) => <a key={guide.path} href={guide.path}>{guide.title}</a>)}
          </nav>
        </section>
      ) : null}
      {regions.map(({ region, guides }, i) => (
        <section key={region} id={"destination-" + i} className={styles.section}>
          <div className={styles.sectionHead}>
            <h2>{region}</h2><span>{guides.length} {guides.length === 1 ? "guide" : "guides"}</span>
          </div>
          <div className={styles.grid}>
          {guides.map((g) => {
            const art = guideHero(g.slug);
            const hasImage = Boolean(art?.src);
            const imageCaption = art?.cardCaption || art?.caption || null;
            return <article key={g.slug} className={`${styles.card} ${hasImage ? "" : styles.cardWithoutMedia}`} data-guide-card={g.slug}><a href={"/guides/" + g.slug} className={styles.cardLink}>
              {/* Wayfind Guide Visual Standard (docs/design/guide-visual-standard.md,
                  GVS-1: index card = 16:10). The caption/credit note below stays its
                  own hand-rolled markup — GuideFigure only owns the photo box here,
                  since the credit line must sit OUTSIDE this clickable <a>. */}
              {hasImage ? <GuideFigure role="card" image={{ ...art, position: art.position || "center" }} showCaption={false} /> : null}
              <div className={styles.cardBody}>
                <p className={styles.cardRegion}>{region}</p>
                <h3>{g.title}</h3>
                <p className={styles.description}>{g.description}</p>
                <span className={styles.read}>Explore the guide <span aria-hidden="true">↗</span></span>
              </div>
            </a>
              {imageCaption || art?.credit || art?.license ? <div className={styles.imageNote}>
                {imageCaption ? <p className={styles.cardCaption}>{imageCaption}{art.fullFrame ? " Full frame. Source license retained." : art.modificationNotice ? " Resized; display crop. Source license retained." : ""}</p> : null}
                {art?.credit || art?.license ? <p className={styles.credit}>
                  {art.credit ? <PhotoCreditLink href={art.source}>Image: {art.credit}</PhotoCreditLink> : null}
                  {art.credit && art.license ? " · " : ""}
                  {art.license ? <PhotoCreditLink href={art.licenseUrl || art.source}>{art.license}</PhotoCreditLink> : null}
                </p> : null}
              </div> : null}
            </article>;
          })}
          </div>
        </section>
      ))}
      {/* The hub's one primary CTA. Orlando is not an arbitrary pick: it is the
          hub's dominant demand — /guides/things-to-do-orlando-not-theme-parks
          (40 people/30d) and /things-to-do/orlando (30) are the top two entry
          pages into this section, and the hub itself measured 12 sessions at
          100% dead with zero engagement events before this block existed.
          The href is our own /api/viator/go, never a partner domain. */}
      <HubConversion
        surface="guides_hub"
        slugKey="guide_slug"
        slug="guides-hub"
        city="Orlando"
        category="tours"
        cta={{
          label: "See tours & tickets in Orlando",
          href: experienceGoUrl("things to do", "Orlando", "guides_hub", null, { surface: "guides_hub" }),
          provider: "viator",
          offerId: "guides_hub:orlando",
          monetized: true,
          variant: "hub_tours_v1",
          position: 1,
        }}
        next={{ label: "Read the Orlando guide", href: "/guides/things-to-do-orlando-not-theme-parks" }}
      />
      {pastCount || standalonePast.length ? (
        <section className={styles.section} aria-labelledby="guides-past-title" data-guides-past-link>
          <div className={styles.sectionHead}>
            <h2 id="guides-past-title">Already happened</h2><span>{pastCount} {pastCount === 1 ? "guide" : "guides"}</span>
          </div>
          <p className={styles.description}>Event weekends and seasonal editions that have wrapped. <a href="/guides/past" style={S.link}>See past guides</a></p>
          {standalonePast.map(({ slug, label }) => <p key={slug} className={styles.description}><a href={`/guides/${slug}`} style={S.link}>{label}</a></p>)}
        </section>
      ) : null}
      <section className={styles.section} aria-labelledby="guides-hub-links-title" data-guides-hub-links="">
        <div className={styles.sectionHead}><h2 id="guides-hub-links-title">Explore more Florida hubs</h2></div>
        <nav className={styles.regions} aria-label="More Wayfind Florida hubs">
          <a href="/things-to-do">Things to do by city</a>
          <a href="/restaurants">Restaurants by city</a>
          <a href="/beaches">Florida beaches</a>
          <a href="/florida/this-weekend">This weekend in Florida</a>
          <a href="/florida/weekend">Weekend itineraries</a>
          <a href="/grand-openings">Florida grand openings</a>
          <a href="/compare">Florida showdowns</a>
          <a href="/why-locals-go">Why locals go</a>
          <a href="/reports/florida-free-things-to-do-index-2027">2027 Free Things Index</a>
          <a href="/places">All Florida places</a>
        </nav>
      </section>
      <p style={S.foot}>Planning around a specific spot? <a href="/" style={S.link}>Open Wayfind</a> and search it, or start with what each city is known for: <a href="/culture/orlando" style={S.link}>Orlando</a>, <a href="/culture/sarasota" style={S.link}>Sarasota</a>, <a href="/culture/tampa" style={S.link}>Tampa</a>.</p>
    </div>
  );
}
