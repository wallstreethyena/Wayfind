import GuideFigure from "./GuideFigure";
import ArticleLinkBoundary from "./ArticleLinkBoundary";
import { articleLinkMeasurement } from "../../lib/articleLinkMeasurement.js";
import { FIELD_IMAGES } from "../../lib/fieldGuideImages.js";
import { fieldArticlePlanLinks } from "../../lib/fieldArticleLinks.js";
import PhotoFallbackTile from "./PhotoFallbackTile.js";
import PhotoCreditLink from "./PhotoCreditLink.js";
import styles from "./FloridaFieldArticle.module.css";

function articleLink(label, href) {
  const measurement = articleLinkMeasurement(href, label);
  return measurement ? <ArticleLinkBoundary href={href} measurement={measurement}>{label}</ArticleLinkBoundary> : <a href={href}>{label}</a>;
}

// "$55 to $80" from a show's [lowest, highest] organizer seat price; a free
// show (price null) is included with paid gate admission.
export function concertPriceLabel(price) {
  if (!Array.isArray(price)) return "Free with paid gate admission";
  const [lo, hi] = price;
  return lo === hi ? "$" + lo : "$" + lo + " to $" + hi;
}

// 2026-12-27 (owner: "there was no photos there"): each act shows a real,
// freely licensed photo of that performer with its credit bottom right, or
// the shared no-photo tile when no licensed photo exists. Never a stand-in.
function ConcertPhoto({ show }) {
  const p = show.photo;
  if (!p) return <div className={styles.showPhoto}><PhotoFallbackTile name={show.act} category="concert" icon="🎤" /></div>;
  return <figure className={styles.showPhoto}>
    <img src={p.src} alt={p.alt} width={p.width} height={p.height} loading="lazy" decoding="async" />
    <figcaption data-photo-credit>
      <PhotoCreditLink href={p.source} rel="noreferrer">Photo: {p.credit}</PhotoCreditLink>
      {" · "}{p.licenseUrl ? <PhotoCreditLink href={p.licenseUrl} rel="noreferrer">{p.license}</PhotoCreditLink> : p.license}
    </figcaption>
  </figure>;
}

// 2026-12-26: an event's verified headline lineup (organizer page) with the
// organizer's own seller links. Off-site organizer ticket links carry
// data-wf-outbound-ticket so the tap is counted, never rewritten.
function concertSection(article) {
  const c = article.concerts;
  if (!c || !Array.isArray(c.shows) || c.shows.length === 0) return null;
  const outbound = { "data-wf-outbound-ticket": "organizer", "data-wf-content-id": article.slug };
  return { id: "visit-concerts", title: c.title, body: <>
    <p>{c.note} <span className={styles.checked}>Checked <time dateTime={c.checked[0]}>{c.checked[1]}</time>.</span></p>
    <p className={styles.concertAction}><a className={styles.ticketButton} href={c.action.href} target="_blank" rel="nofollow noopener" {...outbound}>{c.action.label}<span aria-hidden="true"> ↗</span></a></p>
    <ol className={styles.concerts}>{c.shows.map((show) =>
      <li key={show.date + show.time + show.act}>
        <ConcertPhoto show={show} />
        <div className={styles.show}>
          <time dateTime={show.date}>{show.day} · {show.time}</time>
          <strong>{show.act}</strong>
          <span>{concertPriceLabel(show.price)}</span>
        </div>
        <a className={styles.showTicket} href={show.href} target="_blank" rel="nofollow noopener" aria-label={(show.price ? show.act + " tickets" : "Gate ticket for " + show.act) + " on Etix"} {...outbound}>{show.price ? "Tickets" : "Gate ticket"}<span aria-hidden="true"> ↗</span></a>
      </li>)}</ol>
  </> };
}

export function fieldArticleSections(article, officialAction, includeOfficial = false) {
  const plans = fieldArticlePlanLinks(article, officialAction, includeOfficial);
  const concerts = concertSection(article);
  return [
    { id: "visit-facts", title: "Visit decisions", body: <dl className={styles.facts}>{article.facts.map(([term, value]) =>
      <div key={term}><dt>{term}</dt><dd>{value}</dd></div>)}</dl> },
    ...(concerts ? [concerts] : []),
    ...article.sections.map(([title, ...paragraphs], i) => ({
      id: "visit-section-" + (i + 1), title, body: paragraphs.map((paragraph) => <p key={paragraph}>{paragraph}</p>),
    })),
    { id: "visit-links", title: "Plan your visit", body: <ul className={styles.links}>{plans.map(([label, href]) =>
      <li key={href}>{articleLink(label, href)}</li>)}</ul> },
    { id: "visit-sources", title: "Sources", body: <ul className={styles.links}>{article.sources.map(([label, href, note]) =>
      <li key={href}>{articleLink(label, href)} — {note}</li>)}</ul> },
  ];
}

export function EventFieldArticle({ article }) {
  return <section id="visit-guide" data-event-section="Visit guide" aria-labelledby="visit-guide-heading" tabIndex={-1} className={styles.event}>
    <h2 id="visit-guide-heading">{article.title}</h2>
    <p className={styles.byline}>By <a href="/about">Gabriel Pereira</a> · Updated <time dateTime={article.updated?.[0] || "2026-12-03"}>{article.updated?.[1] || "December 3, 2026"}</time></p>
    <div className={styles.article}>
      <p>{article.intro}</p>
      <GuideFigure image={FIELD_IMAGES[article.slug]} role="pick" />
      {fieldArticleSections(article, article.officialAction, true).map(({ id, title, body }) =>
        <section key={id} id={id} aria-labelledby={id + "-heading"}><h3 id={id + "-heading"}>{title}</h3>{body}</section>)}
    </div>
  </section>;
}
