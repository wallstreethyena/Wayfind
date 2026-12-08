"use client";
import { useState } from "react";
import CardPhoto from "./CardPhoto.js";
import { isGooglePlaceId } from "../../lib/placePhoto.js";
import { BAND_COLOR, SCORE_TOKENS, formatScore, getScoreBand, isValidScore, pinGlyphColor } from "../../lib/score.js";
import { useReserveEntry } from "../../lib/reserveClient.js";
import ReserveSurfaceEntry from "./ReserveSurfaceEntry.js";
// Picks the site AI returns for "one restaurant", "best brunch?", "3 bars in St Pete" (owner 2026-11-28: answer
// exactly what was asked). Exactly the places the server chose, each with its open or hours status, a link to its
// Wayfind page, "Book a table" for restaurants (a tap starts the booking, it never books), and one small optional
// "Turn this into a plan" button. Nothing here builds a plan unless that button is pressed.
// The kit palette's values, copied here on purpose: importing ./kit would pull the homepage card code into the
// chat's lazy chunk and split it into a shared chunk the homepage then downloads (check-bundle, 2026-11-28).
const C = { card: "#1C2230", border: "#2D3748", accent: "#F97316", green: "#22C55E", text: "#F1F5F9", muted: "#94A3B8", light: "#CBD5E1" };

const STATUS_COLOR = { open: C.green, today: C.green, unknown: C.muted, later: C.muted };

// The place's own photo across the top of the card (owner 2026-12-08: chat picks were text only). The photo search
// returned comes first; a place without one asks only for a photo Wayfind already holds (nospend), so the chat never
// buys a photo. No photo at all means no photo block, never an empty box and never another place's picture.
export function recPhotoSrc(p) {
  if (p && typeof p.photo === "string" && p.photo.trim()) return p.photo.trim();
  const id = p && typeof p.id === "string" ? p.id : "";
  return isGooglePlaceId(id) ? "/api/photo?place=" + encodeURIComponent(id) + "&nospend=1" : null;
}

function RecPhoto({ pick }) {
  const src = recPhotoSrc(pick);
  const [gone, setGone] = useState(false);
  if (!src || gone) return null;
  return (
    <div data-wf-rec-photo={pick.id} style={{ position: "relative", aspectRatio: "16 / 9", background: "#0F1420", overflow: "hidden" }}>
      <CardPhoto src={src} alt={pick.name} loading="lazy" onError={() => setGone(true)}
        style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
    </div>
  );
}

// The Wayfind Score badge, the same look as the site's place cards (kit WayfindScoreBadge), drawn here so the chat
// chunk does not pull in the homepage card code. It sits top right of the card's text, never on the photo (owner
// rule 2026-08-26). The number comes from the server, already the site's own displayed score; no score, no badge.
function RecScore({ score }) {
  if (!isValidScore(score)) return null;
  const band = getScoreBand(score);
  const color = BAND_COLOR[band];
  const glyph = pinGlyphColor(band);
  return (
    <span role="img" data-wf-rec-score={formatScore(score)} aria-label={`Wayfind Score ${formatScore(score)} out of 10`}
      style={{ display: "inline-flex", alignItems: "stretch", flexShrink: 0, background: SCORE_TOKENS.bg, border: `2px solid ${color}`, borderRadius: 9, overflow: "hidden", lineHeight: 1 }}>
      <span aria-hidden="true" style={{ display: "flex", alignItems: "center", justifyContent: "center", width: 22, background: color }}>
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke={glyph} strokeWidth="2.4" strokeLinecap="round" strokeLinejoin="round">
          <path d="M20 10c0 6-8 12-8 12s-8-6-8-12a8 8 0 0 1 16 0z" />
          <circle cx="12" cy="10" r="2.6" fill={glyph} stroke="none" />
        </svg>
      </span>
      <span style={{ display: "flex", flexDirection: "column", justifyContent: "center", gap: 1, padding: "3px 7px 3px 6px" }}>
        <span style={{ fontSize: 7, fontWeight: 800, letterSpacing: "0.8px", color: SCORE_TOKENS.muted }}>WAYFIND</span>
        <span style={{ fontSize: 14, fontWeight: 800, color: SCORE_TOKENS.text, display: "flex", alignItems: "baseline", gap: 2 }}>
          {formatScore(score)}
          <span style={{ fontSize: 8, fontWeight: 700, color: SCORE_TOKENS.muted }}>/10</span>
        </span>
      </span>
    </span>
  );
}

function TableAction({ pick, disabled, onBook }) {
  const entry = useReserveEntry(pick);
  if (!entry) return null;
  const label = entry.lane === "request" ? "Request a table" : "Check tables";
  return (
    <button type="button" data-wf-rec-book={pick.id} disabled={disabled} onClick={() => onBook({ placeId: pick.id, name: pick.name })}
      style={{ marginTop: 8, background: "transparent", border: `1px solid ${C.border}`, color: C.text, borderRadius: 999, padding: "6px 12px", fontWeight: 700, cursor: "pointer", minHeight: 32 }}>
      {label}
    </button>
  );
}

export default function PlannerRecs({ picks, planPrompt, disabled, onBook, onPlan }) {
  const list = Array.isArray(picks) ? picks.filter((p) => p && p.id && p.name) : [];
  if (!list.length) return null;
  return (
    <div data-wf-recs={list.length} style={{ margin: "8px 0 4px", display: "grid", gap: 8 }}>
      {list.map((p, i) => {
        // A many-part answer ("dinner then something fun") titles each step once, above its first pick.
        const heading = p.group && p.group !== list[i - 1]?.group ? p.group : null;
        const meta = [p.type, p.city, Number.isFinite(p.distanceMi) ? `${p.distanceMi} mi` : null].filter(Boolean).join(" · ");
        return (
          <div key={(p.group || "") + p.id} style={{ display: "grid", gap: 6 }}>
          {heading ? <div data-wf-rec-group={heading} style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.3, textTransform: "uppercase", color: C.accent, marginTop: i ? 6 : 0 }}>{heading}</div> : null}
          <div data-wf-rec={p.id} data-wf-rec-status={p.status} style={{ background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden" }}>
            <RecPhoto pick={p} />
            <div style={{ padding: "10px 12px" }}>
            <div style={{ display: "flex", alignItems: "flex-start", justifyContent: "space-between", gap: 10 }}>
              <div style={{ fontSize: 16, fontWeight: 800, color: C.text, overflowWrap: "anywhere", minWidth: 0 }}>
                {p.href ? <a href={p.href} style={{ color: C.text, textDecoration: "none" }}>{p.name}</a> : p.name}
              </div>
              <RecScore score={p.score} />
            </div>
            {meta ? <div style={{ fontSize: 12.5, color: C.muted, marginTop: 2, overflowWrap: "anywhere" }}>{meta}</div> : null}
            {p.statusLabel ? <div style={{ fontSize: 12.5, fontWeight: 700, color: STATUS_COLOR[p.status] || C.muted, marginTop: 4 }}>{p.statusLabel}</div> : null}
            {(p.fitReason || p.take) ? <div style={{ fontSize: 13, color: C.light, marginTop: 4, lineHeight: 1.4 }}>{p.fitReason || p.take}</div> : null}
            {p.cta ? (
              <a href={p.cta.href} rel={p.cta.rel} target="_blank" aria-label={`${p.cta.label}: ${p.name}`}
                style={{ marginTop: 4, display: "inline-flex", alignItems: "center", minHeight: 44, color: C.accent, fontSize: 13, fontWeight: 800 }}>
                {p.cta.label}
              </a>
            ) : null}
            {p.isFood && onBook && !p.cta ? <TableAction pick={p} disabled={disabled} onBook={onBook} /> : <ReserveSurfaceEntry place={p} surface="planner_recs" />}
            </div>
          </div>
          </div>
        );
      })}
      {planPrompt && onPlan ? (
        <button type="button" data-wf-rec-plan="1" disabled={disabled} onClick={() => onPlan(planPrompt)}
          style={{ justifySelf: "start", background: "transparent", border: "none", color: C.accent, fontSize: 13, fontWeight: 700, padding: "4px 2px", cursor: "pointer", minHeight: 32 }}>
          Turn this into a plan
        </button>
      ) : null}
    </div>
  );
}
