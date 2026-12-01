import RailCard, { RailDots, RailNav } from "./RailCard";
import RailHeading from "./RailHeading";
import { railClickContext } from "../../lib/posterTickets.js";
import { EDITORIAL_CONTEXT_PHOTOS } from "../../lib/editorialContextPhotos.js";
import pickPhotos from "../../data/guide-pick-photos/florida-new-years-eve-2026.json";

const RED_SHOE_PHOTO = pickPhotos.picks["Key West New Year's Eve High Heel Shoe Drop"];
const ST_AUGUSTINE_PHOTO = pickPhotos.picks["Light Up the NIGHT! New Year's Eve Firework Show"];
const JACKSONVILLE_PHOTO = pickPhotos.picks["Jacksonville New Year's Eve Fireworks"];
const ARCHIVE_PHOTOS = {
  "key-west-red-shoe-2026": RED_SHOE_PHOTO,
  "st-augustine-light-up-the-night-2026": ST_AUGUSTINE_PHOTO,
  "jacksonville-riverfront-fireworks-2026": JACKSONVILLE_PHOTO,
};
const ILLUSTRATIONS = {
  downtown: ["fireworks-crowd-silhouette", "fireworks-behind-palms"],
  beach: ["fireworks-gulf-beach-pier", "fireworks-beach-palm-fronds"],
  spectacles: ["fireworks-behind-palms", "fireworks-crowd-silhouette"],
  family: ["fireworks-beach-palm-fronds", "fireworks-crowd-silhouette"],
  nightlife: ["nye-party-confetti-champagne", "nye-champagne-confetti-table"],
  food: ["nye-champagne-confetti-table", "nye-party-confetti-champagne"],
  drops: ["fireworks-crowd-silhouette", "nye-party-confetti-champagne"],
  concerts: ["outdoor-concert-lawn", "nye-party-confetti-champagne"],
};

function NYECard({ card, railId, index }) {
  const href = card.detailHref || card.officialHref || card.ticket?.href;
  const archive = ARCHIVE_PHOTOS[card.editionPickId || card.id];
  const illustrationKeys = ILLUSTRATIONS[railId];
  const illustration = EDITORIAL_CONTEXT_PHOTOS.find((photo) => photo.key === illustrationKeys[index % illustrationKeys.length]);
  const image = card.photo || archive?.src || illustration?.src;
  const credit = card.photo ? card.photoAttr : archive?.credit || (illustration?.credit && "Illustration · " + illustration.credit);
  const creditHref = card.photo ? card.photoAttrHref : archive?.creditHref || illustration?.creditHref;
  const ticket = card.ticket;
  const sponsored = ticket?.rel.includes("sponsored") || false;
  const commerce = sponsored ? railClickContext(ticket.href, "nye_hub", card.id) : null;
  return <RailCard
    title={card.name}
    photo={image}
    photoAttr={credit}
    photoAttrHref={creditHref}
    photoPosition={card.photo ? undefined : archive?.position || illustration?.position}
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
    actionItem={{ id: card.id, type: "event", title: card.name, image: image || null, url: href || "", provider: card.source }}
    surface="nye_hub"
  />;
}

export default function NewYearsEveRails({ rails }) {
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
          {cards.map((card, index) => <NYECard key={card.key} card={card} railId={id} index={index} />)}
        </div>
        <RailDots railId={railId} count={cards.length} />
      </section>;
    })}
  </div>;
}
