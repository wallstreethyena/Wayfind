import RailCard, { RailDots, RailNav } from "./RailCard";
import RailHeading from "./RailHeading";
import { railClickContext } from "../../lib/posterTickets.js";
import { NYE_PHOTO_CONTEXT_LABELS } from "../../lib/newYearsEvePhotos.js";

function NYECard({ card, photo, index }) {
  const href = card.detailHref || card.officialHref || card.ticket?.href;
  const hasReviewedPhoto = photo && photo.context !== "illustration";
  const keepCreditedEventPhoto = !hasReviewedPhoto && card.photo && card.photoAttr && card.photoAttrHref;
  const image = keepCreditedEventPhoto ? card.photo : photo?.src;
  const context = keepCreditedEventPhoto ? null : NYE_PHOTO_CONTEXT_LABELS[photo?.context];
  const credit = keepCreditedEventPhoto ? card.photoAttr : [context, photo?.credit].filter(Boolean).join(" · ");
  const creditHref = keepCreditedEventPhoto ? card.photoAttrHref : photo?.creditHref;
  const ticket = card.ticket;
  const sponsored = ticket?.rel.includes("sponsored") || false;
  const commerce = sponsored ? railClickContext(ticket.href, "nye_hub", card.id) : null;
  return <RailCard
    title={card.name}
    photo={image}
    photoAttr={credit}
    photoAttrHref={creditHref}
    photoPosition={keepCreditedEventPhoto ? undefined : photo?.position}
    eagerMedia={index < 2}
    when={{ label: "NEW YEAR'S EVE", value: card.when + (card.centralTime ? " CT" : ""), tone: "later" }}
    facts={[card.city, card.venue !== card.city && card.venue, card.price].filter(Boolean)}
    href={href}
    external={href?.startsWith("https://")}
    cta={ticket ? {
      href: ticket.href, label: ticket.label, external: ticket.href.startsWith("https://"), sponsored,
      commerce,
    } : href ? { href, label: "Event details", external: href.startsWith("https://") } : null}
    disclose={sponsored}
    actionItem={{ id: card.id, type: "event", title: card.name, image: image || null, omitPhoto: !!context, url: href || "", provider: card.source }}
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
          {cards.map((card, index) => <NYECard key={card.key} card={card} photo={photosById.get(card.id)} index={index} />)}
        </div>
        <RailDots railId={railId} count={cards.length} />
      </section>;
    })}
  </div>;
}
