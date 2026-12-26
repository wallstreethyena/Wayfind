import { eventActionFields } from "../../lib/shareContext.js";
import RailCard, { RailDots, RailNav } from "./RailCard";
import RailHeading from "./RailHeading";
import { railClickContext } from "../../lib/posterTickets.js";
import { publicPhotoLicense } from "../../lib/publicPhotoLicense.js";
import { optimizeCardPhotoSrc } from "../../lib/startImageUrl.js";
const PHOTO_CONTEXT = { venue: "Venue photo", archive: "Past edition", performer: "Performer photo", area: "Area photo" };
// The designed tile for a card with no photo of its own (lib/eventPlaceholder.js
// rule, owner 2026-10-08): drawn art, announced as an illustration, never a photo.
const NYE_TILE = { icon: "🥂", label: "New Year's Eve", tint: "linear-gradient(160deg,#2B2410,#0E0B05)" };
const FIREWORKS_TILE = { icon: "🎆", label: "Fireworks", tint: "linear-gradient(160deg,#1B2440,#090D1A)" };
const FIREWORKS_RAILS = new Set(["downtown", "beach", "spectacles"]);

function NYECard({ card, railId, reviewedPhoto }) {
  const href = card.detailHref || card.officialHref || card.ticket?.href;
  // Only a photo of this event or its venue. With none, the card shows its
  // designed tile, never a stock picture (owner 2026-12-24, lib/holidayRows.js).
  const image = reviewedPhoto?.src || card.photo || null;
  // These rails sit below the ticket picks, so no card here is on the first
  // screen. They used to load their first two photos eagerly as raw 1280px
  // files (13 preloads, about 2 MB, Dec 25 phone lab), ahead of the page's
  // real first photo. Now every photo is lazy, low priority and resized by
  // /_next/image, with the raw file kept as the one retry (same rule as the
  // Christmas rails).
  const optImage = image ? optimizeCardPhotoSrc(image, { width: 1200, quality: 75 }) : null;
  const rawImageFallback = optImage && optImage !== image ? image : null;
  const credit = reviewedPhoto
    ? [PHOTO_CONTEXT[reviewedPhoto.context], reviewedPhoto.credit, publicPhotoLicense(reviewedPhoto.license), reviewedPhoto.modificationNotice && "Adapted"].filter(Boolean).join(" · ")
    : card.photo ? card.photoAttr : null;
  const photoPosition = reviewedPhoto?.position || undefined;
  const creditHref = reviewedPhoto?.creditHref || (card.photo ? card.photoAttrHref : undefined);
  const ticket = card.ticket;
  const sponsored = ticket?.rel.includes("sponsored") || false;
  const commerce = sponsored ? railClickContext(ticket.href, "nye_hub", card.id) : null;
  return <RailCard
    title={card.name}
    photo={optImage || null}
    photoFallback={rawImageFallback}
    photoAttr={credit}
    photoAttrHref={creditHref}
    photoPosition={photoPosition}
    placeholder={image ? null : (card.fireworks || FIREWORKS_RAILS.has(railId) ? FIREWORKS_TILE : NYE_TILE)}
    eagerMedia={false}
    mediaPriority="low"
    when={{ label: "NEW YEAR'S EVE", value: card.when + (card.centralTime ? " CT" : ""), tone: "later" }}
    facts={[card.city, card.venue !== card.city && card.venue, card.price].filter(Boolean)}
    href={href}
    external={href?.startsWith("https://")}
    cta={ticket ? {
      href: ticket.href, label: ticket.label, external: ticket.href.startsWith("https://"), sponsored,
      commerce,
    } : href ? { href, label: "Event details", external: href.startsWith("https://") } : null}
    disclose={sponsored}
    actionItem={{ ...eventActionFields(card), id: card.id, type: "event", title: card.name, image: image || null, url: href || "", provider: card.source }}
    surface="nye_hub"
  />;
}

export default function NewYearsEveRails({ rails, photosById }) {
  if (!rails.length) return null;
  return <div id="nye-rails">
    <nav className="wf-nye-topics" aria-label="Jump to a New Year's Eve category">
      {rails.map(({ id, title }) => <a key={id} href={"#nye-theme-" + id}>{title}</a>)}
    </nav>
    {rails.map(({ id, title, cards }) => {
      const railId = "nye-theme-" + id;
      const heading = railId + "-title";
      return <section className="wf-nye-rail" key={id} id={railId} aria-labelledby={heading}>
        <RailHeading id={heading} title={title}>
          <RailNav railId={railId} count={cards.length} unit="events" />
        </RailHeading>
        <div className="wf-rail" data-rail={railId} aria-labelledby={heading}>
          {cards.map((card) => <NYECard key={card.key} card={card} railId={id} reviewedPhoto={photosById?.get(card.id)} />)}
        </div>
        <RailDots railId={railId} count={cards.length} />
      </section>;
    })}
  </div>;
}
