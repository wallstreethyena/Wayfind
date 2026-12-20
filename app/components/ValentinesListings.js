// Valentine's Day 2027 listings (lib/valentines.js). Server rendered so
// crawlers read every name, price, place and date without running JavaScript.
// Options, not orders: every experience and event Wayfind holds for an area is
// shown (experiences by rating, events by start date) and the reader picks.
// Book buttons go through /api/commerce/go by product code, never a raw
// partner URL; event buttons use each event's own ticket action.
import CommerceClickBeacon from "./CommerceClickBeacon";
import RailCard, { RailDots, RailNav } from "./RailCard";
import RailHeading from "./RailHeading";
import { NyeCardGrid, nyeStyles } from "./NewYearsEveListings";
import StayNearbyBox from "./StayNearbyBox";
import styles from "./ValentinesListings.module.css";

function ExperienceCard({ card, surface, rank = null }) {
  const photo = card.image?.src || null;
  const reviews = card.rating && card.reviews
    ? `${card.rating.toFixed(1)} ★ (${card.reviews.toLocaleString("en-US")} reviews on Viator)`
    : null;
  return <RailCard
    photo={photo}
    photoAttr={photo ? "Viator" : null}
    rank={rank}
    title={card.name}
    facts={[card.place, card.price, card.duration, reviews]}
    take={card.pitch}
    actionItem={{ id: card.id, type: "experience", title: card.name, image: photo, url: card.href, provider: "viator" }}
    separateActions
    ctaNode={<a className="wf-place-card-book wf-rail-card-cta" href={card.href} rel="sponsored nofollow noopener" target="_blank"
      aria-label={`See availability for ${card.name} on Viator`} data-commerce-surface={surface} data-vday-book={card.id}>{card.cta}</a>}
  />;
}

function ValentinesExperienceRail({ cards, surface, regionId, headingLevel }) {
  const railId = `vday-${regionId}-experiences`;
  const hasMultiple = cards.length > 1;
  const descriptions = cards.filter((card) => card.pitch);
  return <section className={styles.block}>
    <RailHeading title="Book a date" id={`${railId}-title`} headingLevel={headingLevel}>
      {hasMultiple ? <RailNav railId={railId} count={cards.length} loaded={cards.length} unit="experiences" /> : null}
    </RailHeading>
    <div className={hasMultiple ? "wf-rail" : "wf-rail wf-rail-solo"} data-rail={railId}
      role="region" aria-labelledby={`${railId}-title`} tabIndex={hasMultiple ? 0 : undefined}>
      {cards.map((card) => <ExperienceCard key={card.key} card={card} surface={surface} />)}
    </div>
    {hasMultiple ? <RailDots railId={railId} count={cards.length} /> : null}
    {descriptions.length ? <details className={styles.tourDescriptions}>
      <summary>Tour descriptions</summary>
      <dl>{descriptions.map((card) => <div key={card.key}>
        <dt>{card.name}</dt>
        <dd>{card.pitch}</dd>
      </div>)}</dl>
    </details> : null}
  </section>;
}

function RestaurantCard({ card }) {
  const reviews = `${card.rating.toFixed(1)} ★ (${card.reviews.toLocaleString("en-US")} Google reviews)`;
  return <RailCard
    photo={card.photo}
    place={{ id: card.id, name: card.name }}
    title={card.name}
    eyebrow={card.type}
    score={card.score}
    facts={[card.town, card.price, reviews]}
    take={card.pitch}
    actionItem={{ id: card.id, placeId: card.id, type: "place", title: card.name, url: card.href }}
    separateActions
    ctaNode={<a className="wf-place-card-book wf-rail-card-cta" href={card.href}
      aria-label={`See ${card.name} on Wayfind`} data-vday-dinner={card.id}>See the restaurant</a>}
  />;
}

/** Romantic dinner picks for one area: several options, ordered by the Wayfind Score. */
function ValentinesRestaurantRail({ cards, regionId, headingLevel }) {
  const railId = `vday-${regionId}-dinner`;
  const hasMultiple = cards.length > 1;
  return <section className={styles.block} data-vday-restaurants={regionId}>
    <RailHeading title="Romantic dinner for two" id={`${railId}-title`} headingLevel={headingLevel}>
      {hasMultiple ? <RailNav railId={railId} count={cards.length} loaded={cards.length} unit="restaurants" /> : null}
    </RailHeading>
    <div className={hasMultiple ? "wf-rail" : "wf-rail wf-rail-solo"} data-rail={railId}
      role="region" aria-labelledby={`${railId}-title`} tabIndex={hasMultiple ? 0 : undefined}>
      {cards.map((card) => <RestaurantCard key={card.key} card={card} />)}
    </div>
    {hasMultiple ? <RailDots railId={railId} count={cards.length} /> : null}
  </section>;
}

/** Statewide: the most booked Valentine's date idea in each part of Florida. */
export function ValentinesTopPicks({ cards, surface }) {
  if (!cards || cards.length < 2) return null;
  const railId = "vday-top-picks";
  return <section className={styles.block} data-vday-top-picks="" aria-labelledby={`${railId}-title`}>
    <RailHeading title="Most popular Valentine’s date ideas in Florida" id={`${railId}-title`} headingLevel={2}>
      <RailNav railId={railId} count={cards.length} loaded={cards.length} unit="date ideas" />
    </RailHeading>
    <p className={styles.lede}>Ranked by how many couples have booked and reviewed them on Viator, one favorite from each part of Florida.</p>
    <div className="wf-rail" data-rail={railId} role="region" aria-labelledby={`${railId}-title`} tabIndex={0}>
      {cards.map((card, i) => <ExperienceCard key={card.key} card={card} surface={surface} rank={i + 1} />)}
    </div>
    <RailDots railId={railId} count={cards.length} />
  </section>;
}

/** Hotels and Vrbo homes for Valentine's Saturday night in one area. */
export function ValentinesStayBox({ stay }) {
  if (!stay) return null;
  return <StayNearbyBox href={stay.hotels.href} venue={stay.city} nights={stay.nights} surface={stay.surface}
    contentId={stay.content} homes={stay.homes} homesSurface={stay.homesSurface}
    kicker="Make it a weekend" title={`Where to stay in ${stay.city} for Valentine’s weekend`} />;
}

function ValentinesDinnerLinks({ region }) {
  if (!region.dinner || !region.dinner.length) return null;
  return <ul className={nyeStyles.links}>
    {region.dinner.map((d) => <li key={d.key}><a href={d.href}>{d.label}</a></li>)}
  </ul>;
}

/** One area's block: what to book, what is on that weekend, where to eat. */
export function ValentinesRegionBlock({ region, surface, headingLevel = 3 }) {
  return <>
    {region.experiences.length
      ? <ValentinesExperienceRail cards={region.experiences} surface={surface} regionId={region.id} headingLevel={headingLevel} />
      : null}
    {region.events.length ? <section className={styles.block}>
      <RailHeading title="On Valentine’s weekend, Feb 12 to 15" headingLevel={headingLevel} />
      <NyeCardGrid cards={region.events} surface={surface} />
    </section> : null}
    {region.restaurants?.length
      ? <ValentinesRestaurantRail cards={region.restaurants} regionId={region.id} headingLevel={headingLevel} />
      : null}
    {region.dinner?.length ? <section className={styles.block}>
      <RailHeading title={region.restaurants?.length ? "More places to eat" : "Dinner for two"} headingLevel={headingLevel} />
      <ValentinesDinnerLinks region={region} />
    </section> : null}
  </>;
}

/** The statewide list: one section per area, with a jump row on top. */
export default function ValentinesListings({ model, surface, id = "vday-listings" }) {
  // An area shows when it has anything to plan: bookable dates, weekend
  // events or a full set of romantic dinner picks.
  const regions = model.regions.filter((r) => r.count > 0 || (r.restaurants && r.restaurants.length));
  return <div className={nyeStyles.wrap} id={id}>
    <CommerceClickBeacon surface={surface} />
    <nav className={nyeStyles.jump} aria-label="Jump to an area">
      {regions.map((r) => <a key={r.id} href={"#vday-" + r.id}>{r.label}<span>{r.count + (r.restaurants ? r.restaurants.length : 0)}</span></a>)}
      {model.elsewhere.length ? <a href="#vday-elsewhere">Elsewhere<span>{model.elsewhere.length}</span></a> : null}
    </nav>
    {regions.map((r) => <section key={r.id} id={"vday-" + r.id} className={nyeStyles.region} aria-labelledby={"vday-h-" + r.id}>
      <div className={nyeStyles.regionHead}>
        <h2 id={"vday-h-" + r.id}>Valentine&rsquo;s Day in {r.place}</h2>
        {r.hasPage ? <a href={r.path}>See all {r.label} plans →</a> : null}
      </div>
      <ValentinesRegionBlock region={r} surface={surface} />
    </section>)}
    {model.elsewhere.length ? <section id="vday-elsewhere" className={nyeStyles.region} aria-labelledby="vday-h-elsewhere">
      <div className={nyeStyles.regionHead}><h2 id="vday-h-elsewhere">Elsewhere in Florida on Valentine&rsquo;s weekend</h2></div>
      <NyeCardGrid cards={model.elsewhere} surface={surface} />
    </section> : null}
    <ValentinesListingNote />
  </div>;
}

export function ValentinesListingNote() {
  return <p className={nyeStyles.note}>Event dates come from each organizer&rsquo;s own site; tour prices, lengths and ratings come from Viator and can change. Check the listing before you go. Book and ticket links may earn Wayfind a commission; it never changes what is listed or the order.</p>;
}

export function ValentinesFaq({ faq }) {
  return <div className={styles.faq}>
    {faq.map((f) => <div key={f.q}><h3>{f.q}</h3><p>{f.a}</p></div>)}
  </div>;
}
