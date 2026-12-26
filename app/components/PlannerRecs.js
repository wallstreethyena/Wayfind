"use client";
import { useEffect, useRef, useState } from "react";
import CardPhoto from "./CardPhoto.js";
import PhotoFallbackTile from "./PhotoFallbackTile.js";
import { isGooglePlaceId } from "../../lib/placePhoto.js";
import { isHostedShelfPhoto, isProxyPhotoSrc } from "../../lib/holidayShelfPhoto.js";
import { optimizeCardPhotoSrc } from "../../lib/startImageUrl.js";
import { BAND_COLOR, SCORE_TOKENS, formatScore, getScoreBand, isValidScore, pinGlyphColor } from "../../lib/score.js";
import { useReserveEntry } from "../../lib/reserveClient.js";
import { styleHtml } from "../../lib/styleHtml.js";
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
  const raw = p && typeof p.photo === "string" ? p.photo.trim() : "";
  // A file we host paints through the image optimizer. A proxy URL is a client
  // JSON lookup, which is what left the Santa deck on the diagonal tile.
  if (raw && isHostedShelfPhoto(raw)) return optimizeCardPhotoSrc(raw, { width: 1200, quality: 75 });
  if (raw && !isProxyPhotoSrc(raw)) return raw;
  const id = p && typeof p.id === "string" ? p.id : "";
  if (raw && isProxyPhotoSrc(raw) && isGooglePlaceId(id)) return raw;
  return isGooglePlaceId(id) ? "/api/photo?place=" + encodeURIComponent(id) + "&nospend=1" : null;
}

// Every card has the same photo block, so every card is the same size (owner 2026-12-09: "everything should be the
// same size"). A place with no usable photo gets the site's one honest "no photo" tile in that block, never an empty
// box, never a shorter card and never another place's picture.
function RecPhoto({ pick, eager = false }) {
  const src = recPhotoSrc(pick);
  const category = pick.isFood ? "food" : pick.type;
  return (
    <div data-wf-rec-photo={pick.id} style={{ position: "relative", aspectRatio: "16 / 9", background: "#0F1420", overflow: "hidden", flex: "none" }}>
      {src
        ? <CardPhoto src={src} alt={pick.name} loading={eager ? "eager" : "lazy"} fetchPriority={eager ? "high" : "low"} width={640} height={360} fallbackCategory={category} draggable={false}
            style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />
        : <PhotoFallbackTile name={pick.name} category={category} />}
    </div>
  );
}

// The Wayfind Score badge, the same look as the site's place cards (kit WayfindScoreBadge), drawn here so the chat
// chunk does not pull in the homepage card code. It sits top right of the card's text, never on the photo (owner
// rule 2026-08-26). The number comes from the server, already the site's own displayed score; no score, no badge.
function RecScore({ score, compact = false }) {
  if (!isValidScore(score)) return null;
  const band = getScoreBand(score);
  const color = BAND_COLOR[band];
  const glyph = pinGlyphColor(band);
  // A card waiting behind the front one shows only its edge, so its score shrinks to the number alone and stays readable.
  if (compact) return (
    <span role="img" data-wf-rec-score={formatScore(score)} data-wf-rec-score-compact="1" aria-label={`Wayfind Score ${formatScore(score)} out of 10`}
      style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", flexShrink: 0, minWidth: 30, height: 24, padding: "0 4px", boxSizing: "border-box", background: SCORE_TOKENS.bg, border: `2px solid ${color}`, borderRadius: 8, fontSize: 13, fontWeight: 800, color: SCORE_TOKENS.text, lineHeight: 1 }}>
      {formatScore(score)}
    </span>
  );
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
      style={{ background: "transparent", border: `1px solid ${C.border}`, color: C.text, borderRadius: 999, padding: "6px 12px", fontWeight: 700, cursor: "pointer", minHeight: 32 }}>
      {label}
    </button>
  );
}

const ONE_LINE = { whiteSpace: "nowrap", overflow: "hidden", textOverflow: "ellipsis" };

// ONE pick card. Every card has the same parts in the same order (photo, name on up to two lines, one line each for
// the facts and the hours, up to two for the reason, then one action row pinned to the bottom), and the deck stretches all of its
// cards to the tallest one, so no card is ever a different size from its neighbours.
// With onPick (the Group Vote search) the card is a choice, not a link: its name is plain text, the hours line is
// left out (search results carry no hours, and none are made up), and the one action is a clear button that picks it.
function RecCard({ pick: p, slot, disabled, onBook, onPick, pickLabel: label, showStatus = false }) {
  // A table pick names what its own tap does ("Check open times"), so the label can come from the pick.
  const pickLabel = typeof label === "function" ? label(p) : label;
  const front = slot === "front" || slot === "solo";
  const picking = typeof onPick === "function";
  const meta = [p.type, p.city, Number.isFinite(p.distanceMi) ? `${p.distanceMi} mi` : null].filter(Boolean).join(" · ");
  const reason = p.fitReason || p.take || "";
  return (
    <div data-wf-rec={p.id} data-wf-rec-status={p.status} inert={front ? undefined : "true"}
      style={{ display: "flex", flexDirection: "column", height: "100%", boxSizing: "border-box", background: C.card, border: `1px solid ${C.border}`, borderRadius: 14, overflow: "hidden", pointerEvents: front ? "auto" : "none" }}>
      <RecPhoto pick={p} eager={front} />
      <div style={{ display: "flex", flexDirection: "column", flex: "1 1 auto", padding: "10px 12px", minWidth: 0 }}>
        <div style={{ display: "flex", flexDirection: slot === "left" ? "row-reverse" : "row", alignItems: "flex-start", justifyContent: "space-between", gap: 8 }}>
          <div style={{ fontSize: 15, fontWeight: 800, lineHeight: 1.25, minHeight: "2.5em", color: C.text, overflowWrap: "anywhere", minWidth: 0, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden" }}>
            {p.href && !picking ? <a href={p.href} style={{ color: C.text, textDecoration: "none" }}>{p.name}</a> : p.name}
          </div>
          <RecScore score={p.score} compact={!front} />
        </div>
        <div style={{ fontSize: 12.5, lineHeight: "17px", minHeight: 17, color: C.muted, marginTop: 4, ...ONE_LINE }}>{meta}</div>
        {picking && !showStatus ? null : <div style={{ fontSize: 12.5, lineHeight: "17px", minHeight: 17, fontWeight: 700, color: STATUS_COLOR[p.status] || C.muted, marginTop: 3, ...ONE_LINE }}>{p.statusLabel || ""}</div>}
        <div style={{ fontSize: 13, lineHeight: "18px", minHeight: 36, color: C.light, marginTop: 3, display: "-webkit-box", WebkitBoxOrient: "vertical", WebkitLineClamp: 2, overflow: "hidden", overflowWrap: "anywhere" }}>{reason}</div>
        <div data-wf-rec-actions={p.id} style={{ marginTop: "auto", paddingTop: 4, minHeight: 44, display: "flex", flexWrap: "wrap", alignItems: "center", gap: "0 12px" }}>
          {picking ? (
            <button type="button" data-wf-rec-pick={p.id} disabled={disabled} onClick={() => onPick(p)} aria-label={`${pickLabel}: ${p.name}`}
              style={{ display: "inline-flex", alignItems: "center", justifyContent: "center", minHeight: 40, padding: "0 18px", border: "none", borderRadius: 999, background: C.accent, color: "#040810", font: "inherit", fontSize: 13.5, fontWeight: 800, cursor: "pointer" }}>
              {pickLabel}
            </button>
          ) : null}
          {!picking && p.cta ? (
            <a href={p.cta.href} rel={p.cta.rel} target="_blank" aria-label={`${p.cta.label}: ${p.name}`}
              style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: C.accent, fontSize: 13, fontWeight: 800 }}>
              {p.cta.label}
            </a>
          ) : null}
          {picking ? null : p.isFood && onBook && !p.cta ? <TableAction pick={p} disabled={disabled} onBook={onBook} /> : <ReserveSurfaceEntry place={p} surface="planner_recs" />}
          {p.call && p.status !== "open" ? (
            <a href={p.call.href} data-wf-rec-call={p.id} aria-label={`Call ${p.name}, ${p.call.label}`}
              style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: C.accent, fontSize: 13, fontWeight: 800, textDecoration: "none", whiteSpace: "nowrap" }}>
              Call {p.call.label}
            </a>
          ) : null}
          {!picking && !p.cta && p.href ? (
            <a href={p.href} data-wf-rec-details={p.id} aria-label={`See details: ${p.name}`}
              style={{ display: "inline-flex", alignItems: "center", minHeight: 44, color: C.accent, fontSize: 13, fontWeight: 800, textDecoration: "none" }}>
              See details
            </a>
          ) : null}
        </div>
      </div>
    </div>
  );
}

// Where each card sits. The front card is whole; the next and the one before wait fanned out behind it with their
// score showing at the edge; with more than three, the rest wait hidden in the stack.
export function recDeckSlot(i, front, n) {
  if (n <= 1) return "solo";
  if (i === front) return "front";
  if (i === (front + 1) % n) return "right";
  if (n > 2 && i === (front - 1 + n) % n) return "left";
  return "stack";
}
const SLOT_STYLE = {
  solo: { transform: "none", zIndex: 3 },
  front: { transform: "none", zIndex: 3, boxShadow: "0 12px 26px rgba(0,0,0,.55)" },
  right: { transform: "translateX(24%) rotate(5deg) scale(.88)", zIndex: 2, filter: "brightness(.8)" },
  left: { transform: "translateX(-24%) rotate(-5deg) scale(.88)", zIndex: 2, filter: "brightness(.8)" },
  stack: { transform: "scale(.84)", zIndex: 1, opacity: 0, pointerEvents: "none" },
};
const SWIPE_PX = 36;
const SLIDE = "transform .4s cubic-bezier(.2,.8,.2,1), opacity .3s ease, filter .3s ease";
// One column that may be narrower than its text. A plain grid column grows to its longest one-line text, and a long
// reason pushed every card off the right edge of a phone (owner, 2026-12-25).
const ONE_COLUMN = "minmax(0, 1fr)";

// Which way a finger is going, decided once per touch: "x" turns the deck, "y" stays the chat's own scroll.
export function swipeAxis(dx, dy) {
  if (!dx && !dy) return null;
  return Math.abs(dx) > Math.abs(dy) ? "x" : "y";
}
// 1 = next card, -1 = the one before, 0 = too short to mean it.
export function swipeStep(dx) {
  if (Math.abs(dx) < SWIPE_PX) return 0;
  return dx < 0 ? 1 : -1;
}

// Finger swipes. The chat behind the deck scrolls, and iPhone Safari hands a sideways drag to that scroll and cancels
// the pointer events, so the deck never turned there. A sideways finger is claimed here on its first move (a listener
// that may call preventDefault), the front card follows it, and a cancelled touch still counts as far as it got.
function useFingerSwipe(stageRef, on, turnRef, swipedRef) {
  useEffect(() => {
    const stage = stageRef.current;
    if (!on || !stage) return undefined;
    let t = null;
    const release = () => {
      if (t && t.card) { t.card.style.transition = SLIDE; t.card.style.transform = "none"; }
      t = null;
    };
    const start = (e) => {
      release();
      if (e.touches.length !== 1) return;
      const p = e.touches[0];
      swipedRef.current = false;
      t = { id: p.identifier, x: p.clientX, y: p.clientY, dx: 0, axis: null, card: null };
    };
    const move = (e) => {
      if (!t) return;
      if (e.touches.length !== 1) { release(); return; }
      const p = e.touches[0];
      if (p.identifier !== t.id) return;
      const dx = p.clientX - t.x;
      if (!t.axis) t.axis = swipeAxis(dx, p.clientY - t.y);
      if (t.axis !== "x") return;
      if (e.cancelable) e.preventDefault();
      t.dx = dx;
      if (!t.card) {
        t.card = stage.querySelector('[data-wf-rec-slot="front"]');
        if (t.card) t.card.style.transition = "none";
      }
      if (t.card) t.card.style.transform = `translateX(${Math.round(dx)}px) rotate(${(dx / 40).toFixed(2)}deg)`;
    };
    const end = () => {
      if (!t) return;
      const step = t.axis === "x" ? swipeStep(t.dx) : 0;
      release();
      if (!step) return;
      swipedRef.current = true;
      turnRef.current(step);
      // A touch swipe sends no click to clear the flag, so it clears itself.
      setTimeout(() => { swipedRef.current = false; }, 350);
    };
    stage.addEventListener("touchstart", start, { passive: true });
    stage.addEventListener("touchmove", move, { passive: false });
    stage.addEventListener("touchend", end);
    stage.addEventListener("touchcancel", end);
    return () => {
      stage.removeEventListener("touchstart", start);
      stage.removeEventListener("touchmove", move);
      stage.removeEventListener("touchend", end);
      stage.removeEventListener("touchcancel", end);
    };
  }, [on, stageRef, turnRef, swipedRef]);
}

// THE DECK (owner 2026-12-09: "stacked like cards that you can swipe left and right but you can see the score",
// like the share menu's deck). The picks sit stacked in one spot: a swipe, a tap on a card behind, or the arrow keys
// brings the next one to the front. All cards share one grid cell, so they are all exactly the same size.
// The Group Vote search shows its results in this same deck (owner 2026-12-12: "it should look like this"): it
// passes onPick, and each card's action becomes one button that picks that place.
export function RecDeck({ picks, disabled, onBook, onPick, pickLabel = "Pick this spot", showStatus = false }) {
  const n = picks.length;
  const [front, setFront] = useState(0);
  const downX = useRef(null);
  const swiped = useRef(false);
  const at = front < n ? front : 0;
  const turn = (step) => setFront((f) => ((f < n ? f : 0) + step + n) % n);
  const many = n > 1;
  const stageRef = useRef(null);
  const turnRef = useRef(turn);
  useEffect(() => { turnRef.current = turn; });
  useFingerSwipe(stageRef, many, turnRef, swiped);
  return (
    <div data-wf-rec-deck={n} style={{ minWidth: 0, maxWidth: "100%" }}>
      <style dangerouslySetInnerHTML={styleHtml("@media (prefers-reduced-motion: reduce){[data-wf-rec-slot]{transition:none!important}}")} />
      <div ref={stageRef} data-wf-rec-stage="1" role="group" aria-roledescription={many ? "carousel" : undefined} aria-label={many ? `${n} picks. Swipe or use the arrow keys to see each one.` : undefined}
        tabIndex={many ? 0 : undefined}
        onPointerDown={many ? (e) => { if (e.pointerType === "touch") return; downX.current = e.clientX; swiped.current = false; } : undefined}
        onPointerUp={many ? (e) => {
          if (downX.current === null) return;
          const dx = e.clientX - downX.current;
          downX.current = null;
          const step = swipeStep(dx);
          if (!step) return;
          swiped.current = true;
          turn(step);
          setTimeout(() => { swiped.current = false; }, 350);
        } : undefined}
        onPointerCancel={many ? () => { downX.current = null; } : undefined}
        onClickCapture={many ? (e) => { if (swiped.current) { swiped.current = false; e.preventDefault(); e.stopPropagation(); } } : undefined}
        onKeyDown={many ? (e) => {
          if (e.key === "ArrowRight") { e.preventDefault(); turn(1); }
          else if (e.key === "ArrowLeft") { e.preventDefault(); turn(-1); }
        } : undefined}
        style={{ display: "grid", gridTemplateColumns: ONE_COLUMN, padding: "6px 0 14px", overflow: "hidden", touchAction: "pan-y", WebkitUserSelect: "none", userSelect: "none", outline: "none" }}>
        {picks.map((p, i) => {
          const slot = recDeckSlot(i, at, n);
          return (
            <div key={p.id} data-wf-rec-slot={slot} aria-hidden={slot === "front" || slot === "solo" ? undefined : true}
              onClick={slot === "left" || slot === "right" ? () => setFront(i) : undefined}
              style={{ gridArea: "1 / 1", width: "72%", justifySelf: many ? "center" : "start", borderRadius: 14, willChange: "transform", cursor: slot === "left" || slot === "right" ? "pointer" : undefined,
                transition: SLIDE, ...SLOT_STYLE[slot] }}>
              <RecCard pick={p} slot={slot} disabled={disabled} onBook={onBook} onPick={onPick} pickLabel={pickLabel} showStatus={showStatus} />
            </div>
          );
        })}
      </div>
      {many ? (
        <div data-wf-rec-dots={n} aria-hidden="true" style={{ display: "flex", justifyContent: "center", gap: 6, marginTop: 2 }}>
          {picks.map((p, i) => (
            <span key={p.id} data-wf-rec-dot={i === at ? "1" : "0"} style={{ display: "block", height: 6, width: i === at ? 18 : 6, borderRadius: 99, background: i === at ? C.accent : "#3A4252", transition: "width .3s ease, background-color .3s ease" }} />
          ))}
        </div>
      ) : null}
    </div>
  );
}

export default function PlannerRecs({ picks, planPrompt, disabled, onBook, onPlan }) {
  const list = Array.isArray(picks) ? picks.filter((p) => p && p.id && p.name) : [];
  if (!list.length) return null;
  // A many-part answer ("dinner then something fun") is one deck per step, each titled once above its deck.
  const steps = [];
  for (const p of list) {
    const last = steps[steps.length - 1];
    if (last && (last.group || "") === (p.group || "")) last.picks.push(p);
    else steps.push({ group: p.group || "", picks: [p] });
  }
  return (
    <div data-wf-recs={list.length} style={{ margin: "8px 0 4px", display: "grid", gridTemplateColumns: ONE_COLUMN, gap: 8 }}>
      {steps.map((step, i) => (
        <div key={step.group + ":" + step.picks[0].id} style={{ display: "grid", gridTemplateColumns: ONE_COLUMN, gap: 6, minWidth: 0 }}>
          {step.group ? <div data-wf-rec-group={step.group} style={{ fontSize: 12, fontWeight: 800, letterSpacing: 0.3, textTransform: "uppercase", color: C.accent, marginTop: i ? 6 : 0 }}>{step.group}</div> : null}
          <RecDeck picks={step.picks} disabled={disabled} onBook={onBook} />
        </div>
      ))}
      {planPrompt && onPlan ? (
        <button type="button" data-wf-rec-plan="1" disabled={disabled} onClick={() => onPlan(planPrompt)}
          style={{ justifySelf: "start", background: "transparent", border: "none", color: C.accent, fontSize: 13, fontWeight: 700, padding: "4px 2px", cursor: "pointer", minHeight: 32 }}>
          Turn this into a plan
        </button>
      ) : null}
    </div>
  );
}
