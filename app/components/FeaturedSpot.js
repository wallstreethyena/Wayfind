// app/components/FeaturedSpot.js — the labeled "Featured" block at the top of a
// city page (lib/featuredSpots.js). Server rendered, no client code, no score,
// no rank number. It sits ABOVE the ranked list and outside it.
import { FEATURED_LABEL, FEATURED_NOTE, featuredHref } from "../../lib/featuredSpots.js";
import { placePath } from "../../lib/placePaths.js";
import { wayfindAwardFor } from "../../lib/wayfindAwards.js";

const S = {
  wrap: { margin: "14px 0 18px", display: "grid", gap: 10 },
  card: { display: "block", textDecoration: "none", color: "#E6EDF3", background: "linear-gradient(135deg,#1C2230 0%,#161B22 100%)", border: "1px solid #F97316", borderRadius: 16, padding: "14px 16px", minHeight: 44 },
  top: { display: "flex", alignItems: "center", gap: 8, flexWrap: "wrap", margin: "0 0 6px" },
  label: { fontSize: 11.5, fontWeight: 800, letterSpacing: 0.8, textTransform: "uppercase", color: "#0D1117", background: "#F97316", borderRadius: 999, padding: "3px 10px" },
  town: { fontSize: 12.5, fontWeight: 700, color: "#CBD5E1" },
  name: { fontSize: 18, fontWeight: 800, color: "#FFFFFF", margin: "0 0 4px", lineHeight: 1.25 },
  award: { fontSize: 13.5, fontWeight: 700, color: "#FBBF24", margin: "0 0 4px" },
  line: { fontSize: 14, color: "#C9D1D9", margin: "0 0 6px" },
  cta: { fontSize: 13.5, fontWeight: 800, color: "#F97316" },
  note: { fontSize: 11.5, color: "#8B949E", margin: 0 },
};

export default function FeaturedSpot({ spots }) {
  if (!Array.isArray(spots) || spots.length === 0) return null;
  return (
    <section aria-label="Featured spots" data-featured-spots="" style={S.wrap}>
      {spots.map((s) => {
        const award = wayfindAwardFor(s.placeId);
        return (
          <a key={s.id} href={featuredHref(placePath, s)} style={S.card} data-featured-spot={s.id} aria-label={`${FEATURED_LABEL}: ${s.name} in ${s.town}. Opens its Wayfind page.`}>
            <div style={S.top}>
              <span style={S.label}>{FEATURED_LABEL}</span>
              <span style={S.town}>{s.town}</span>
            </div>
            <p style={S.name}>{s.name}</p>
            {award ? <p style={S.award}>{`Wayfind ${award.title} winner`}</p> : null}
            {s.line ? <p style={S.line}>{s.line}</p> : null}
            <span style={S.cta}>See it on Wayfind ›</span>
          </a>
        );
      })}
      <p style={S.note}>{FEATURED_NOTE} The ranked list below is ordered on merit only, and rankings are never for sale.</p>
    </section>
  );
}
