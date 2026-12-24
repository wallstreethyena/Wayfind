import { notFound } from "next/navigation.js";
import { SITE_URL } from "../../../lib/site";
import { styleHtml } from "../../../lib/styleHtml.js";
import { siteTodayStr } from "../../../lib/siteTime.js";
import { visitorScheduleNote } from "../../../lib/visitorScheduleNote.js";
import { GUIDE_OFFER_COMMISSION_LINE } from "../../../lib/affiliateDisclosure.js";
import { cachedCuratedEventList } from "../../../lib/curatedEventsCache";
import CommerceClickBeacon from "../../components/CommerceClickBeacon";
import PhotoCreditLink from "../../components/PhotoCreditLink.js";
import ShareButton from "../../components/ShareButton";
import { COMPARE_CSS } from "../compareCss.js";
import { guidePhotoSrcSet } from "../../../lib/guideImageUrl.js";
import { tripCrossLinksFor } from "../../../lib/tripCrossLinks.js";
import {
  COMPARE_PAGES, COMPARE_SLUGS, COMPARE_HUB_PATH, COMPARE_UPDATED, comparePage, comparePath, compareTicketHref,
  compareStayHref, comparePageSchema, currentSeriesEvent, isSoldOutEvent, eventDateRange, eventPagePath,
} from "../../../lib/comparePages.js";

// Head-to-head pages (owner 2026-12-04). One cached copy per matchup. The two
// Christmas matchups read the hourly curated event list (the same cache entry
// as /florida-events) so their dates and sold-out state stay current.
export const revalidate = 3600;
// The two holiday matchups are NOT built at deploy time: a build-time event read is a
// deliberate skip (returns []), which would publish an empty holiday section for the
// first hour. They render on their first request and are cached from then on.
// Any slug outside COMPARE_SLUGS is a 404.
export const dynamicParams = true;

export function generateStaticParams() {
  return COMPARE_PAGES.filter((p) => !p.seasonal).map((p) => ({ slug: p.slug }));
}

// Shares the /florida-events hub cache entry rather than adding another copy.
const fetchHubEvents = cachedCuratedEventList("fetchHubEvents", ["florida-events-hub-packed-v3-holiday-discovery"]);

const abs = (src) => (/^https?:/.test(src) ? src : SITE_URL + src);

export function generateMetadata({ params }) {
  const page = comparePage(params.slug);
  if (!page) return {};
  const url = SITE_URL + comparePath(page.slug);
  const img = page.sides[0].photo;
  return {
    title: page.title + " | Wayfind",
    description: page.description,
    keywords: page.keywords,
    alternates: { canonical: url },
    robots: { index: true, follow: true, googleBot: { index: true, follow: true, "max-image-preview": "large", "max-snippet": -1 } },
    openGraph: { title: page.title, description: page.description, url, siteName: "Wayfind", type: "article", images: [{ url: abs(img.src), alt: img.alt, width: img.width, height: img.height }] },
    twitter: { card: "summary_large_image", title: page.title, description: page.description, images: [{ url: abs(img.src), alt: img.alt }] },
  };
}

function Credit({ photo }) {
  return <>{photo.caption} Photo: <PhotoCreditLink href={photo.creditHref} rel="nofollow">{photo.credit}</PhotoCreditLink>, <PhotoCreditLink href={photo.licenseUrl} rel="nofollow">{photo.license}</PhotoCreditLink></>;
}

function BuyBox({ page, offer }) {
  const href = compareTicketHref(page, offer);
  if (!href) return null;
  const also = offer.also ? compareTicketHref(page, offer.also) : null;
  return <div className="cmp-buy" data-compare-buy={offer.provider}>
    <a className="cmp-buy-main" href={href} rel="nofollow sponsored noopener" target="_blank">{offer.label} ↗</a>
    <span className="cmp-buy-via">{offer.via}</span>
    {also ? <a className="cmp-buy-also" href={also} rel="nofollow sponsored noopener" target="_blank" data-compare-also={offer.also.provider}>Also on {offer.also.seller}</a> : null}
  </div>;
}

function EventRow({ row, seriesId }) {
  if (!row) return null;
  const soldOut = isSoldOutEvent(row);
  const href = eventPagePath(row);
  return <article className="cmp-ev" data-compare-event={seriesId} data-sold-out={soldOut ? "true" : "false"}>
    {soldOut ? <div className="cmp-soldout" aria-label="Sold out">SOLD OUT</div> : null}
    <h4><a href={href}>{row.short_title || row.event_name}</a></h4>
    <p className="cmp-ev-when">{eventDateRange(row)}{row.select_nights ? " · select nights" : ""}</p>
    {visitorScheduleNote(row.schedule_note) ? <p className="cmp-ev-note">{visitorScheduleNote(row.schedule_note)}</p> : null}
    <div className="cmp-ev-acts"><a href={href}>{soldOut ? "See details" : "Dates, tickets and tips"}</a></div>
  </article>;
}

export default async function ComparePage({ params }) {
  const page = comparePage(params.slug);
  if (!page || !COMPARE_SLUGS.includes(page.slug)) notFound();
  const [a, b] = page.sides;
  const today = siteTodayStr();
  let events = [];
  let eventsRead = false;
  if (page.seasonal) {
    try { events = await fetchHubEvents(); eventsRead = Array.isArray(events) && events.length > 0; } catch { events = []; }
  }
  const seasonCols = page.seasonal ? page.sides.map((s) => ({ side: s, rows: (s.series || []).map((id) => ({ id, row: currentSeriesEvent(events, id, today) })) })) : [];
  const anySeason = seasonCols.some((c) => c.rows.some((r) => r.row));
  const schema = comparePageSchema(page);
  const shareUrl = SITE_URL + comparePath(page.slug);
  const others = COMPARE_PAGES.filter((p) => p.slug !== page.slug);
  // Curated trip cross links (lib/tripCrossLinks.js). Merit only, no ranking input.
  // Dedupe by href against everything the "More Florida comparisons" list already links.
  const shownHrefs = new Set([...others.map((o) => comparePath(o.slug)), ...page.related.map((r) => r.href)]);
  const tripLinks = tripCrossLinksFor("/compare/" + page.slug).filter((l) => !shownHrefs.has(l.to));
  const heroSizes = "(max-width: 680px) 50vw, 480px";
  const sideSizes = "(max-width: 680px) calc(100vw - 32px), 470px";
  const heroSrcSets = [a, b].map((s) => guidePhotoSrcSet(s.photo.src, { maxWidth: s.photo.width || 1200 }));
  const hasUnsplashHero = [a, b].some((s) => /^https:\/\/images\.unsplash\.com\//i.test(String(s.photo.src || "")));
  return <main className="cmp" data-compare-page={page.slug}>
    {hasUnsplashHero ? <link rel="preconnect" href="https://images.unsplash.com" /> : null}
    <link
      rel="preload"
      as="image"
      href={heroSrcSets[0] ? undefined : a.photo.src}
      imageSrcSet={heroSrcSets[0]}
      imageSizes={heroSrcSets[0] ? heroSizes : undefined}
      fetchPriority="high"
    />
    <style dangerouslySetInnerHTML={styleHtml(COMPARE_CSS)} />
    <CommerceClickBeacon surface="compare" />
    <script type="application/ld+json" dangerouslySetInnerHTML={{ __html: JSON.stringify(schema).replace(/</g, "\\u003c") }} />
    <a className="cmp-back" href={COMPARE_HUB_PATH}>← All Florida comparisons</a>
    <p className="cmp-eyebrow">{page.seasonal ? "Holiday showdown" : "Florida showdown"}</p>
    <h1>{page.h1}</h1>
    <p className="cmp-dek">{page.description}</p>
    <p className="cmp-meta">By the Wayfind team · Updated {new Date(COMPARE_UPDATED + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })} · <ShareButton url={shareUrl} title={page.title} text={page.description} tone="dark" label="Share" event="page_share" meta={{ surface: "compare", slug: page.slug }} /></p>

    <div className="cmp-hero">
      {[a, b].map((s, i) => <figure key={s.key}>
        <img
          src={s.photo.src}
          srcSet={heroSrcSets[i]}
          sizes={heroSrcSets[i] ? heroSizes : undefined}
          alt={s.photo.alt}
          width={s.photo.width}
          height={s.photo.height}
          loading="eager"
          fetchPriority={i === 0 ? "high" : "low"}
          decoding={i === 0 ? "sync" : "async"}
        />
        <span className="cmp-hero-label" aria-hidden="true">{s.short}</span>
      </figure>)}
      <div className="cmp-vs" aria-hidden="true">VS</div>
    </div>
    <p className="cmp-credits" data-compare-credits="">Left: <Credit photo={a.photo} /> Right: <Credit photo={b.photo} /></p>

    <section className="cmp-answer" aria-label="The short answer">
      <h2>The short answer</h2>
      <p>{page.answer}</p>
    </section>

    <div className="cmp-sides">
      {[a, b].map((s, i) => <section key={s.key} className="cmp-side" data-compare-side={s.key} aria-label={s.name}>
        <img
          src={s.photo.src}
          srcSet={heroSrcSets[i]}
          sizes={heroSrcSets[i] ? sideSizes : undefined}
          alt={s.photo.alt}
          width={s.photo.width}
          height={s.photo.height}
          loading="lazy"
          fetchPriority="low"
          decoding="async"
        />
        <div className="cmp-side-credit">Photo: <PhotoCreditLink href={s.photo.creditHref} rel="nofollow">{s.photo.credit}</PhotoCreditLink>, {s.photo.license}</div>
        <div className="cmp-side-body">
          <h2>{s.name}</h2>
          <p className="cmp-side-label">Best for</p>
          <ul>{s.bestFor.map((x) => <li key={x}>{x}</li>)}</ul>
          <BuyBox page={page} offer={s.ticket} />
        </div>
      </section>)}
    </div>

    <h2 className="cmp-h2" id="side-by-side">Side by side</h2>
    <table className="cmp-table" data-compare-table="">
      <thead><tr><th scope="col"><span className="sr-only" style={{ position: "absolute", width: 1, height: 1, overflow: "hidden", clip: "rect(0,0,0,0)" }}>Feature</span></th><th scope="col">{a.short}</th><th scope="col">{b.short}</th></tr></thead>
      <tbody>{page.rows.map((r) => <tr key={r.label}><th scope="row">{r.label}</th><td>{r.a}</td><td>{r.b}</td></tr>)}</tbody>
    </table>

    {page.seasonal ? <>
      <h2 className="cmp-h2" id="holiday-dates">Holiday dates</h2>
      {anySeason ? <div className="cmp-events">
        {seasonCols.map(({ side: s, rows }) => <div key={s.key} className="cmp-ev-col">
          <h3>{s.short}</h3>
          {rows.filter((r) => r.row).map((r) => <EventRow key={r.id} row={r.row} seriesId={r.id} />)}
          {!rows.some((r) => r.row) ? <p className="cmp-ev-note">This season has ended. Wayfind adds the next season's dates once the park announces them.</p> : null}
        </div>)}
      </div> : eventsRead ? <p className="cmp-ev-note" data-compare-offseason="">This holiday season has ended. Wayfind adds the next season's dates once the parks announce them.</p>
        : <p className="cmp-ev-note" data-compare-dates-unavailable="">Holiday dates are being refreshed. Every date is on <a href="/christmas-in-florida">Christmas in Florida</a>.</p>}
    </> : null}

    <h2 className="cmp-h2" id="who-should-pick">Who should pick which</h2>
    <div className="cmp-picks">
      <div className="cmp-pick"><h3>Pick {a.short} if</h3><p>{page.pickA}</p></div>
      <div className="cmp-pick"><h3>Pick {b.short} if</h3><p>{page.pickB}</p></div>
    </div>

    <h2 className="cmp-h2" id="verdict">Wayfind's verdict</h2>
    <div className="cmp-verdict"><p>{page.verdict}</p></div>

    <h2 className="cmp-h2" id="tickets">{page.ticketsHeading || "Tickets for both"}</h2>
    <div className="cmp-sides" style={{ marginBottom: 0 }}>
      {[a, b].map((s) => <div key={s.key} className="cmp-pick" data-compare-tickets={s.key}>
        <h3>{s.name}</h3>
        <BuyBox page={page} offer={s.ticket} />
      </div>)}
    </div>
    <p className="cmp-disclose">{GUIDE_OFFER_COMMISSION_LINE}</p>

    <h2 className="cmp-h2" id="stay-nearby">Stay nearby</h2>
    <div className="cmp-stay" data-compare-stay="">
      {[a, b].filter((s, i, arr) => arr.findIndex((x) => x.stay === s.stay) === i).map((s) => {
        const href = compareStayHref(page, s);
        return href ? <a key={s.key} href={href} target="_blank" rel="noreferrer nofollow sponsored">
          <span aria-hidden="true" style={{ fontSize: 20 }}>🏨</span>
          <span><strong>Stay near {s.short}</strong><small>Hotels on Booking.com</small></span>
          <em>Check rates ↗</em>
        </a> : null;
      })}
    </div>

    <section className="cmp-faq" aria-label="Questions">
      <h2 className="cmp-h2" id="faq">Questions people ask</h2>
      {page.faqs.map((f) => <div key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
    </section>

    <h2 className="cmp-h2">More Florida comparisons</h2>
    <ul className="cmp-more">
      {others.map((p) => <li key={p.slug}><a href={comparePath(p.slug)}>{p.navTitle}</a></li>)}
      {page.related.map((r) => <li key={r.href}><a href={r.href}>{r.label}</a></li>)}
    </ul>

    {tripLinks.length > 0 ? <section aria-label="Plan the rest of the trip" data-trip-cross-links="">
      <h2 className="cmp-h2">Plan the rest of the trip</h2>
      <ul className="cmp-more">
        {tripLinks.map((l) => <li key={l.to}><a href={l.to}>{l.anchor}<small style={{ display: "block", marginTop: 4, fontSize: 12.5, fontWeight: 500, color: "#8B949E", lineHeight: 1.45 }}>{l.reason}</small></a></li>)}
      </ul>
    </section> : null}

    <p className="cmp-sources" data-compare-sources="">Sources: {page.sources.map((src, i) => <span key={src.url}>{i ? " · " : ""}<a href={src.url} rel="nofollow noopener" target="_blank">{src.label}</a></span>)}. Facts checked {new Date(COMPARE_UPDATED + "T12:00:00Z").toLocaleDateString("en-US", { month: "long", day: "numeric", year: "numeric", timeZone: "UTC" })}. Prices and hours change, so the ticket partner shows the live figures.</p>
  </main>;
}
