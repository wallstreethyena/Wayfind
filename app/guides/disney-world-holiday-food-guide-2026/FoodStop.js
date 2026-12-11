import locations from "../../../lib/disneyChristmasFoodLocations2026.json";
import CreatorPostRail from "../../components/CreatorPostRail";
import holiday from "../holidayGuide.module.css";
import styles from "./page.module.css";

export default function FoodStop({ stop }) {
  const point = locations[stop.id];
  return <section id={stop.id} tabIndex={-1} className={styles.stop} aria-labelledby={stop.id + "-heading"}>
    <p className={styles.kicker}>{stop.venue}</p>
    <h3 id={stop.id + "-heading"}>{stop.title}</h3>
    <p className={holiday.summary}>{stop.summary}</p>
    <CreatorPostRail posts={stop.posts.map((post) => ({ ...post, coverTitle: post.coverTitle || stop.title }))} label={"creator posts about " + stop.title} kicker={stop.venue} headingLevel={4} />
    <dl className={holiday.stopFacts}>
      <div><dt>Find it</dt><dd>{stop.location}</dd></div>
      <div><dt>Reported price</dt><dd>{stop.postedPrice ? <><strong>{stop.postedPrice}</strong>{stop.priceDetail ? " · " + stop.priceDetail : null}</> : "Not listed"}</dd></div>
      <div><dt>Admission</dt><dd>{stop.admission}</dd></div>
      <div><dt>Availability</dt><dd>{stop.availability}</dd></div>
    </dl>
    {stop.planning && <p>{stop.planning}</p>}
    {stop.tip && <aside className={styles.tip}><strong>Plan it well</strong><p>{stop.tip}</p></aside>}
    {stop.address && <p>{stop.address}</p>}
    <div className={holiday.stopLinks}>
      {point && <a href={"https://maps.apple.com/?ll=" + point.lat + "," + point.lng + "&q=" + encodeURIComponent(point.label)} target="_blank" rel="noopener noreferrer">Open {point.label} in Maps ↗</a>}
      {stop.source && <a href={stop.source} target="_blank" rel="noopener noreferrer">Food and availability source ↗</a>}
      {stop.coverage && <a href={stop.coverage.url} target="_blank" rel="noopener noreferrer">{stop.coverage.label} ↗</a>}
      {stop.placeHref && <a href={stop.placeHref}>Open place card</a>}
      <a href="#disney-food-map">Back to the food map ↑</a>
    </div>
  </section>;
}
