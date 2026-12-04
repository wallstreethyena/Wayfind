// The buzzing rail uses the shared place card. Citations sit outside the card.
import RailCard, { RailDots, RailNav } from "./RailCard";
import { BUZZ_MIN_ITEMS } from "../../lib/grokBuzz.js";
import styles from "../buzzing/page.module.css";
import RailHeading from "./RailHeading";

export default function BuzzingNowRail({ items }) {
  const cards = Array.isArray(items) ? items : [];
  if (cards.length < BUZZ_MIN_ITEMS) return null;
  const posts = [];
  for (const card of cards) {
    for (const url of card.citations || []) {
      if (!posts.some((row) => row.url === url)) posts.push({ url, name: card.name });
    }
  }
  return (
    <section aria-labelledby="buzzing-now">
      <RailHeading id="buzzing-now" title="Verified picks from X" description="Open a place to plan a visit. Rankings are never for sale.">
        <RailNav railId="buzzing-picks" count={cards.length} loaded={cards.length} total={cards.length} unit="places" />
      </RailHeading>
      <div className="wf-rail" data-rail="buzzing-picks">
        {cards.map((card) => (
          <RailCard
            key={card.placeId + card.href}
            title={card.name}
            eyebrow={card.town}
            photo={card.photo}
            href={card.href}
            facts={[card.address]}
            take={card.note || null}
            place={{ id: card.placeId, name: card.name }}
            ariaLabel={"Open " + card.name}
          />
        ))}
      </div>
      <RailDots railId="buzzing-picks" count={cards.length} />
      {posts.length ? (
        <details className={styles.sources}>
          <summary>View source posts on X ({posts.length})</summary>
          <ul>
            {posts.map((post) => (
              <li key={post.url}>
                <a href={post.url} rel="noopener noreferrer">{post.name} on X</a>
              </li>
            ))}
          </ul>
        </details>
      ) : null}
    </section>
  );
}
