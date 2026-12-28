// app/components/EditorialIndexCard.js — one venue of the Florida Experiences
// Editorial Index (lib/editorialIndex.js). Renders only from cardModel(), so
// the publish gates, badge rules and holds live in one place.
//
// No import from lib/editorialIndex.js here: this file is also bundled for the
// client filter grid, and that lib carries the whole venue JSON.
//
// The photo credit sits on the photo's bottom right corner (owner rule,
// Dec 10 2026) and links to the source and licence in a new tab.
import LicensedPhoto from "./LicensedPhoto";
import PhotoCreditLink from "./PhotoCreditLink";
import styles from "./EditorialIndex.module.css";
import { publicPhotoLicense } from "../../lib/publicPhotoLicense.js";

export function PhotoCredit({ photo }) {
  return (
    <span className={styles.credit} data-photo-credit>
      Photo:{" "}
      <PhotoCreditLink href={photo.creditHref} rel="nofollow">{photo.credit}</PhotoCreditLink>
      {publicPhotoLicense(photo.license) ? <>{", "}{photo.licenseUrl ? <PhotoCreditLink href={photo.licenseUrl} rel="nofollow license">{publicPhotoLicense(photo.license)}</PhotoCreditLink> : publicPhotoLicense(photo.license)}</> : null}
    </span>
  );
}

export function Badges({ card }) {
  const items = [];
  if (card.michelin) items.push(<a key="m" className={`${styles.badge} ${styles.badgeMichelin}`} href={card.michelin.url} target="_blank" rel="noopener nofollow">{card.michelin.label} 2026</a>);
  for (const jb of card.jamesBeard) items.push(<a key={jb.url} className={styles.badge} href={jb.url} target="_blank" rel="noopener nofollow">{jb.label}</a>);
  if (card.founded) items.push(<span key="f" className={styles.badge}>Since {card.founded}</span>);
  if (card.familyRun) items.push(<span key="fr" className={styles.badge}>Family run</span>);
  if (!items.length) return null;
  return <div className={styles.badges}>{items}</div>;
}

export function SourcesLine({ card }) {
  if (!card.sources.length) return null;
  return (
    <p className={styles.sources}>
      Editorial sources:{" "}
      {card.sources.map((s, i) => (
        <span key={s.url + i}>
          {i ? ", " : ""}
          <a href={s.url} target="_blank" rel="noopener nofollow">{s.name}</a>
          {s.sponsored ? " (sponsored listing)" : ""}
        </span>
      ))}
    </p>
  );
}

export function TipCallout({ card }) {
  if (!card.tip) return null;
  return (
    <aside className={styles.tip}>
      <span className={styles.tipLabel}>Insider tip</span>
      <p>{card.tip}</p>
    </aside>
  );
}

export default function EditorialIndexCard({ card, headingLevel = 3, priority = false }) {
  const H = `h${headingLevel}`;
  const where = card.neighborhood ? `${card.neighborhood}, ${card.city}` : card.city;
  return (
    <article className={styles.card} id={card.id}>
      {card.photo ? (
        <figure className={styles.figure}>
          <LicensedPhoto
            src={card.photo.src}
            alt={card.photo.alt}
            width={card.photo.width}
            height={card.photo.height}
            sizes="(max-width: 700px) calc(100vw - 36px), 420px"
            className={styles.photo}
            style={{ objectPosition: card.photo.position }}
            priority={priority}
          />
          <PhotoCredit photo={card.photo} />
        </figure>
      ) : null}
      <div className={styles.body}>
        <p className={styles.eyebrow}>{card.categoryLabel}{card.cuisine && card.category === "restaurant" ? ` · ${card.cuisine}` : ""} · {where}</p>
        <H className={styles.name}>{card.name}</H>
        <Badges card={card} />
        {card.whyLocalsGo ? (
          <div className={styles.why}>
            <span className={styles.whyLabel}>Why locals go</span>
            <p>{card.whyLocalsGo}</p>
          </div>
        ) : null}
        {card.recommend.length ? <p className={styles.order}><strong>What to order:</strong> {card.recommend.join(", ")}</p> : null}
        <TipCallout card={card} />
        <div className={styles.signals}>
          {card.whyItsHere ? <p className={styles.whyHere}><strong>{"Why it's here:"}</strong> {card.whyItsHere}</p> : null}
          {card.seenIn > 0 ? <span className={styles.seenIn}>Seen in {card.seenIn} {card.seenIn === 1 ? "source" : "sources"}</span> : null}
        </div>
        {card.address ? <p className={styles.address}>{card.address}</p> : null}
        <div className={styles.actions}>
          {card.booking ? <a className={styles.bookBtn} href={card.booking.url} target="_blank" rel="noopener nofollow">Book or plan a visit</a> : null}
          {card.officialUrl ? <a className={styles.siteBtn} href={card.officialUrl} target="_blank" rel="noopener nofollow">Hours and menu</a> : null}
        </div>
        {card.booking ? <p className={styles.asOf}>Booking details {card.booking.asOf}.</p> : null}
        <SourcesLine card={card} />
      </div>
    </article>
  );
}
