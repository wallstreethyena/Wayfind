import { guideMapsUrl } from "../../lib/guidePlaceAddress.js";
import plans from "../../data/guides/visit-plans.json";
import styles from "./GuideVisitPlan.module.css";

export function guideVisitPlan(slug) {
  return Object.hasOwn(plans, slug) ? plans[slug] : null;
}

// renderText wraps prose only (never a heading, address or link label). The guide page
// passes its mention linker so a venue named here links once per page, in reading order.
const PLAIN = (text) => text;

// The prose strings GuideVisitPlan passes through renderText, in the exact order it
// renders them (stops: arrival, why, tip; section paragraphs; nearby: arrival, why,
// tip). The guide page pre-links these in reading order (GuideMentionText prelinkTexts).
export function visitPlanProse(plan) {
  if (!plan) return [];
  const stopText = (stops) => (stops || []).flatMap((stop) => [...(stop.arrival ? [stop.arrival] : []), stop.why, ...(stop.tip ? [stop.tip] : [])]);
  return [
    ...stopText(plan.stops),
    ...(plan.sections || []).flatMap(({ text }) => text.split(/\n\n+/)),
    ...stopText(plan.nearby),
  ];
}

function PlanStops({ stops, heading: Heading, renderText = PLAIN }) {
  return (
    <ul className={styles.stops}>
      {stops.map((stop) => {
        const href = stop.officialEntrance ? stop.source : guideMapsUrl(stop);
        return (
          <li key={stop.name}>
            <Heading>{stop.name}</Heading>
            {stop.arrival ? <p>{renderText(stop.arrival)}</p> : null}
            <p className={styles.address}>
              <span>{stop.address}</span>
              <a href={href} data-visit-directions="" aria-label={`Directions to ${stop.name}`}>{stop.officialEntrance ? "Current directions" : "Directions"}</a>
            </p>
            <p>{renderText(stop.why)}</p>
            {stop.tip ? <p><strong>Tip</strong> · {renderText(stop.tip)}</p> : null}
            {stop.officialEntrance ? null : <p className={styles.reference}><a href={stop.source} aria-label={`Visitor information for ${stop.name}`}>Visitor information</a></p>}
          </li>
        );
      })}
    </ul>
  );
}

export default function GuideVisitPlan({ plan, renderText = PLAIN }) {
  if (!plan) return null;
  return (
    <section className={styles.plan} id="visit-plan" aria-labelledby="visit-plan-title" data-guide-visit-plan="">
      <h2 id="visit-plan-title">Plan your visit</h2>
      <PlanStops stops={plan.stops} heading="h3" renderText={renderText} />
      {plan.sections.map(({ title, text }) => (
        <div key={title} className={styles.section}>
          <h3>{title}</h3>
          {text.split(/\n\n+/).map((paragraph) => <p key={paragraph}>{renderText(paragraph)}</p>)}
        </div>
      ))}
      <div className={styles.nearby}>
        <h3>Worth adding nearby</h3>
        <PlanStops stops={plan.nearby} heading="h4" renderText={renderText} />
      </div>
      {plan.sources.length ? (
        <details className={styles.sources}>
          <summary>Sources and updates</summary>
          <ul>{plan.sources.map(({ label, url }) => <li key={url}><a href={url}>{label}</a></li>)}</ul>
        </details>
      ) : null}
    </section>
  );
}
