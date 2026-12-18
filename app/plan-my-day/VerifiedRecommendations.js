import { useEffect, useId, useState } from "react";
import { prepareDayRecommendations } from "../../lib/dayPlanVerifiedRecommendations.mjs";

function RecommendationCard({ card, theme, isBest }) {
  const details = [card.venue, card.timeLabel, card.priceLabel].filter(Boolean);
  return (
    <article data-day-recommendation={isBest ? "best" : "nearby"} style={{ minWidth: 0, padding: 12, borderRadius: 14, background: theme.card, border: `1px solid ${isBest ? theme.accent : theme.border}` }}>
      <a href={card.href} style={{ display: "flex", minHeight: 44, alignItems: "center", color: theme.text, fontSize: 16, fontWeight: 900, overflowWrap: "anywhere" }}>{card.name}</a>
      {details.length ? <div style={{ color: theme.light, fontSize: 13 }}>{details.join(" · ")}</div> : null}
      {card.reason ? <div style={{ color: theme.muted, fontSize: 12.5, marginTop: 6 }}>{card.reason}</div> : null}
      {card.deviations?.length ? <div style={{ color: theme.gold, fontSize: 12.5, marginTop: 6 }}>{card.deviations.join(" · ")}</div> : null}
    </article>
  );
}

export default function VerifiedRecommendations({ payload, dates, theme }) {
  const headingId = useId();
  const [now, setNow] = useState(() => Date.now());
  const { bestMatch, noVerifiedMatch, nearby, nextExpiry } = prepareDayRecommendations(payload, { dates, now: Math.max(now, Date.now()) });
  useEffect(() => {
    if (nextExpiry == null) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(1, Math.min(nextExpiry - Date.now(), 2_147_483_647)));
    return () => clearTimeout(timer);
  }, [now, nextExpiry]);

  if (!bestMatch && !noVerifiedMatch && !nearby.length) return null;
  return (
    <div data-verified-day-recommendations="" style={{ margin: "14px 0 0" }}>
      {bestMatch || noVerifiedMatch ? (
        <section aria-labelledby={headingId + "-primary"} style={{ marginBottom: nearby.length ? 14 : 0 }}>
          <h3 id={headingId + "-primary"} style={{ color: theme.text, margin: "0 0 8px", fontSize: 17 }}>Best match</h3>
          {bestMatch ? <RecommendationCard card={bestMatch} theme={theme} isBest /> : <p style={{ color: theme.light, fontSize: 13, margin: 0 }}>We couldn’t verify an option that meets every part of your request.</p>}
        </section>
      ) : null}
      {nearby.length ? (
        <section aria-labelledby={headingId + "-nearby"}>
          <h3 id={headingId + "-nearby"} style={{ color: theme.text, margin: "0 0 8px", fontSize: 17 }}>Also worth a look nearby</h3>
          <ul style={{ display: "grid", gap: 8, margin: 0, padding: 0, listStyle: "none" }}>
            {nearby.map(card => <li key={card.id}><RecommendationCard card={card} theme={theme} /></li>)}
          </ul>
        </section>
      ) : null}
    </div>
  );
}
