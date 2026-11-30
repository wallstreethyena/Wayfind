"use client";
// The buzzing rail uses the shared place card. Citations sit outside the card.
import RailCard from "./RailCard";
import RailHeading from "./RailHeading";

export default function BuzzingNowRail({ items }) {
  const cards = Array.isArray(items) ? items : [];
  if (cards.length < 3) return null;
  const posts = [];
  for (const card of cards) {
    for (const url of card.citations || []) {
      if (!posts.some((row) => row.url === url)) posts.push({ url, name: card.name });
    }
  }
  return (
    <section aria-labelledby="buzzing-now">
      <RailHeading id="buzzing-now" title="Buzzing now" description="Florida places people are talking about on X. Nothing here is a paid ranking." />
      <div className="wf-rail">
        {cards.map((card) => (
          <RailCard
            key={card.placeId + card.href}
            title={card.name}
            eyebrow={card.town}
            photo={card.photo}
            href={card.href}
            facts={[card.town]}
            take={card.note || null}
            place={{ id: card.placeId, name: card.name }}
            ariaLabel={"Open " + card.name}
          />
        ))}
      </div>
      {posts.length ? (
        <ul>
          {posts.map((post) => (
            <li key={post.url}>
              <a href={post.url} rel="noopener noreferrer">{post.name} on X</a>
            </li>
          ))}
        </ul>
      ) : null}
    </section>
  );
}
