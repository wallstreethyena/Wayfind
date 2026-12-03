"use client";
// Cache matches for the visitor's town. The card is the shared place card.
// The address and the map link sit with the citation, outside the card body.
import RailCard from "./RailCard";
import RailHeading from "./RailHeading";

export default function BuzzingNearYou({ items, statewide = false }) {
  const cards = Array.isArray(items) ? items : [];
  if (cards.length < 3) return null;
  return (
    <section aria-labelledby="buzzing-near-you" data-buzz-shelf={statewide ? "florida" : "near"}>
      <RailHeading id="buzzing-near-you" title={statewide ? "Buzzing across Florida" : "Buzzing near you"} description={statewide ? "Grok found these places in public posts on X across Florida." : "Grok found these places in public posts on X in your town."} />
      <div className="wf-rail">
        {cards.map((card) => (
          <div key={card.placeId + card.href}>
            <RailCard
              title={card.name}
              eyebrow={card.town}
              photo={card.photo}
              href={card.href}
              facts={[card.town]}
              take={card.note || null}
              place={{ id: card.placeId, name: card.name }}
              ariaLabel={"Open " + card.name}
            />
            <p>
              <a href={card.mapsUrl}>{card.address}</a>
            </p>
            <ul>
              {(card.citations || []).map((url) => (
                <li key={url}>
                  <a href={url} rel="noopener noreferrer">Post on X</a>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </div>
    </section>
  );
}
