import { notFound } from "next/navigation.js";
import { SITE_URL } from "../../../lib/site";
import { styleHtml } from "../../../lib/styleHtml.js";
import { siteTodayStr } from "../../../lib/siteTime.js";
import { safeUrl } from "../../../lib/links.js";
import CardPhoto from "../../components/CardPhoto.js";
import PhotoCreditLink from "../../components/PhotoCreditLink.js";
import ShareButton from "../../components/ShareButton";
import OpeningCard from "../OpeningCard.js";
import { OPENINGS_CSS } from "../openingsCss.js";
import {
  GRAND_OPENINGS_PATH, GRAND_OPENING_SLUGS, OPENING_AREAS, grandOpening, grandOpeningShelves, longDay,
  openedDay, openedLong, openingCategory, openingHeadline, openingPath, openingShelfPhoto, openingState, openingTile, openSinceLine,
} from "../../../lib/grandOpenings.js";
import {
  grandOpeningCityHubLinks, grandOpeningMetaDescription, grandOpeningSearchTitle, grandOpeningStorySchemas,
} from "../../../lib/grandOpeningsSeo.js";
import { hasCleanPlaceSlug, placePath } from "../../../lib/placePaths.js";

// One opening's story page (owner 2026-12-10: "sort of an editorial"): what it
// is, the opening day and ceremony, the background, where it is, the official
// page and the sources. A line with no confirmed fact is left out.
export const revalidate = 3600;
export const dynamicParams = false;

export function generateStaticParams() {
  return GRAND_OPENING_SLUGS.map((slug) => ({ slug }));
}

const ART = { src: "/cards-v8/openings-760.jpg", width: 760, height: 1350, alt: "A chalkboard sign that reads Grand Opening, Welcome" };
const abs = (src) => (/^https?:/.test(src) ? src : SITE_URL + src);

export function generateMetadata({ params }) {
  const entry = grandOpening(params.slug);
  if (!entry) return {};
  const today = siteTodayStr();
  const url = SITE_URL + openingPath(entry.slug);
  const title = openingHeadline(entry, today);
  const searchTitle = grandOpeningSearchTitle(entry, today);
  const description = grandOpeningMetaDescription(entry, today);
  // The share picture is the owner's Grand Opening poster until we hold a licensed photo with known dimensions.
  const sized = entry.photo && entry.photo.width && entry.photo.height ? entry.photo : null;
  const img = sized ? { url: abs(sized.src), alt: sized.alt || entry.name, width: sized.width, height: sized.height } : { url: SITE_URL + ART.src, alt: ART.alt, width: ART.width, height: ART.height };
  return {
    title: searchTitle,
    description,
    alternates: { canonical: url },
    // A place that has left the collection keeps its page for old links, out of search.
    robots: openingState(entry, today) ? { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } } : { index: false, follow: true },
    openGraph: { title, description, url, siteName: "Wayfind", type: "article", images: [{ url: img.url, alt: img.alt, width: img.width, height: img.height }] },
    twitter: { card: "summary_large_image", title, description, images: [{ url: img.url, alt: img.alt }] },
  };
}

export default function GrandOpeningStory({ params }) {
  const entry = grandOpening(params.slug);
  if (!entry) notFound();
  const today = siteTodayStr();
  const state = openingState(entry, today);
  const cat = openingCategory(entry);
  const tile = openingTile(entry, state === "soon" ? "soon" : "open");
  const title = openingHeadline(entry, today);
  const shareUrl = SITE_URL + openingPath(entry.slug);
  const website = safeUrl(entry.website);
  const mapHref = entry.address ? "https://maps.apple.com/?q=" + encodeURIComponent(entry.name + ", " + entry.address) : null;
  const opened = openedDay(entry);
  const shelves = grandOpeningShelves(today);
  const more = [...shelves.open, ...shelves.soon].filter((other) => other.area === entry.area && other.slug !== entry.slug).slice(0, 6);
  const schemas = grandOpeningStorySchemas(entry, SITE_URL, today);
  const placeHref = entry.placeId ? (hasCleanPlaceSlug(entry.placeId) ? placePath(entry.placeId) : "/p/" + encodeURIComponent(entry.placeId)) : null;
  const heroPhoto = openingShelfPhoto(entry, { width: 1080, quality: 60 });
  const cityLinks = grandOpeningCityHubLinks(entry);
  return <main className="go" data-grand-opening={entry.slug} data-opening-state={state || "past"}>
    <style dangerouslySetInnerHTML={styleHtml(OPENINGS_CSS)} />
    {schemas.map((block, i) => <script key={i} type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(block).replace(/</g, "\\u003c") }} />)}
    <a className="go-back" href={GRAND_OPENINGS_PATH}>← All grand openings</a>
    <p className="go-eyebrow">{cat.label} · {entry.city}, Florida</p>
    <h1>{title}</h1>
    <div className="go-status">
      {state === "soon"
        ? <span className="go-pill is-soon">Coming soon{entry.opensOn ? " · Opens " + longDay(entry.opensOn) : entry.openingTarget ? " · " + entry.openingTarget : ""}</span>
        : opened ? <span className="go-pill is-open">Now open · Opened {openedLong(entry)}</span> : null}
      {state === "open" && openSinceLine(entry, today) ? <span className="go-pill is-plain">{openSinceLine(entry, today)}</span> : null}
      <ShareButton url={shareUrl} title={title} text={entry.what} tone="dark" label="Share" event="page_share" meta={{ surface: "grand_openings", slug: entry.slug }} />
    </div>
    <div className="go-hero" style={{ background: tile.tint }}>
      {heroPhoto
        ? <CardPhoto src={heroPhoto} hideCredit={!heroPhoto.startsWith("/api/photo")} alt={entry.photo && entry.photo.alt || entry.name} loading="eager" style={{ objectFit: "cover" }} />
        : <><span className="go-pic-icon" aria-hidden="true">{tile.icon}</span><span className="go-pic-label" data-label={tile.label} aria-hidden="true" data-nosnippet="" /></>}
      {/* Decorative photo badges: the status pill above and the credit line below already say these in text, so the badges draw their words from CSS (data-label); with no photo the chalkboard tile already says Coming soon, so no ribbon is drawn over it, and stay out of the page text, screen readers and Google snippets ("Coming soonComing soon", Gemini 2026-12-23). */}
      {entry.photo && entry.photo.brand ? <span className="go-brand" data-brand-photo="" data-label="Brand photo, not this place" aria-hidden="true" data-nosnippet="" /> : null}
      {state === "soon" && heroPhoto ? <span className="go-ribbon" data-label="Coming soon" aria-hidden="true" data-nosnippet="" /> : null}
    </div>
    {entry.photo && entry.photo.brand ? <p className="go-credit" data-brand-note="">Brand photo, not this place.</p> : null}
    {entry.photo && entry.photo.credit
      ? <p className="go-credit">Photo: {entry.photo.creditHref ? <PhotoCreditLink href={entry.photo.creditHref} rel="nofollow">{entry.photo.credit}</PhotoCreditLink> : entry.photo.credit}</p>
      : heroPhoto ? null : <p className="go-illustration">Illustration, not a photo of the place.</p>}
    <p className="go-lede">{entry.what}</p>
    {entry.ceremony ? <section className="go-box" data-opening-ceremony="">
      <h2>The grand opening</h2>
      <p>{entry.ceremony}</p>
    </section> : null}
    {entry.history ? <section className="go-box" data-opening-history="">
      <h2>The story</h2>
      <p>{entry.history}</p>
    </section> : null}
    {entry.address ? <section className="go-box" data-opening-where="">
      <h2>Where</h2>
      <p>{entry.address}</p>
    </section> : null}
    <div className="go-actions">
      {website ? <a className="go-btn is-main" href={website} target="_blank" rel="noopener" data-opening-official="">Visit the official page ↗</a> : null}
      {placeHref ? <a className="go-btn is-ghost" href={placeHref} data-opening-place="">See photos and its Wayfind score</a> : null}
      {mapHref ? <a className="go-btn is-ghost" href={mapHref} target="_blank" rel="noopener" data-opening-map="">Open in Maps ↗</a> : null}
      <a className="go-btn is-ghost" href={GRAND_OPENINGS_PATH}>See all grand openings</a>
    </div>
    <h2 className="go-h3" style={{ marginTop: 26 }}>Sources</h2>
    <ul className="go-sources" data-opening-sources="">
      {entry.sources.map((source) => {
        const href = safeUrl(source.url);
        return href ? <li key={source.url}><a href={href} target="_blank" rel="nofollow noopener">{source.title || href}</a></li> : null;
      })}
    </ul>
    {entry.announced ? <p className="go-checked" data-opening-announced="">The opening day above is the one the business announced ahead of time.</p> : null}
    <p className="go-checked">Last checked {longDay(entry.verifiedOn)}. Opening dates can move, so confirm on the official page before you go.</p>
    {more.length ? <section aria-label={"More openings around " + OPENING_AREAS[entry.area]}>
      <h2 className="go-h2">More new around {OPENING_AREAS[entry.area]}</h2>
      <div className="go-grid" style={{ marginTop: 12 }}>
        {more.map((other) => <OpeningCard key={other.slug} entry={other} today={today} />)}
      </div>
    </section> : null}
    <nav aria-label={"Explore " + entry.city} data-opening-city-links="" style={{ marginTop: 24 }}>
      <h2 className="go-h3">Explore more around {entry.city}</h2>
      <div className="go-jump" style={{ marginTop: 10 }}>
        {cityLinks.map((link) => <a key={link.href} href={link.href}>{link.label}</a>)}
      </div>
    </nav>
  </main>;
}
