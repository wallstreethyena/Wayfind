"use client";
// "Look closer": a voter reads about any choice without leaving the vote
// (owner, 2026-12-12). Tapping a choice opens it here, lower on the same page,
// and "Back to voting" takes them up again. Every fact shown comes from the
// vote's own verified place data; a fact we do not have is left out, never guessed.
import { C } from "../components/kit.js";
import { toDisplayScore } from "../../lib/score.js";
import { PlaceCard, staleFactsNote } from "./GroupPlaceOptions.js";

export const GROUP_DETAIL_ID = "gb-detail";

const words = (value) => String(value || "").replace(/_/g, " ").trim();
const cap = (value) => { const s = words(value); return s ? s[0].toUpperCase() + s.slice(1) : ""; };
const duration = (mins) => !Number.isFinite(mins) || mins <= 0 ? "" : mins >= 60 ? `About ${Math.round(mins / 60)} ${Math.round(mins / 60) === 1 ? "hour" : "hours"}` : `About ${mins} minutes`;

/** The rows of facts for one choice. Exported so the test reads the same list the page shows. */
export function groupDetailFacts(place) {
  if (!place || place.unavailable) return [];
  const tour = place.kind === "experience";
  const score = Number.isFinite(place.score) ? toDisplayScore(place.score) : null;
  const hours = place.closedTimeIds?.length ? "Known hours clash with at least one of the proposed times."
    : place.hoursStatus === "unverified" && place.hoursNote ? place.hoursNote
    : place.unverifiedTimeIds?.length || ["unverified", "partially_verified"].includes(place.hoursStatus) ? "Hours are not verified for every proposed time. Check with the venue."
    : place.hoursStatus ? "Regular hours fit the proposed times." : "";
  return [
    score != null ? ["Wayfind score", `${score} out of 10${place.scoreContext ? `. ${place.scoreContext}.` : ""}`] : ["Wayfind score", "Score pending"],
    ["What it is", tour ? "Tour" : cap(place.primaryType || place.category)],
    ["Where", place.city || ""],
    tour && place.reviews > 0 ? ["Reviews", `${Number(place.reviews).toLocaleString("en-US")} reviews`] : null,
    tour ? ["How long", duration(place.durationMin)] : null,
    Number.isInteger(place.priceLevel) && place.priceLevel >= 1 && place.priceLevel <= 4 ? ["Price", "$".repeat(place.priceLevel)] : null,
    ["Hours", hours],
  ].filter((row) => row && row[1]);
}

/** Why this choice is in the vote: verified editorial first, then the match reasons. */
export function groupDetailWhy(place) {
  if (!place || place.unavailable) return "";
  if (place.editorial?.status === "verified" && place.editorial.text) return place.editorial.text;
  const reasons = place.comparisonReasons?.length ? place.comparisonReasons : place.matchReasons;
  return reasons?.length ? reasons.join(" · ") : "";
}

export function GroupPlaceDetail({ plan, detailId, selected, onPick, onVote, onBack }) {
  const places = (plan?.places || []).filter((p) => p && p.id && p.name).slice(0, 5);
  if (places.length === 0) return null;
  const place = places.find((p) => p.id === detailId) || null;
  const facts = groupDetailFacts(place), why = groupDetailWhy(place);
  const voted = !!place && selected === place.id;
  // A tap on the card inside this panel must not leave the vote; the full page has its own link below.
  const stay = (e) => { if (e.target?.closest?.("a")) { e.preventDefault(); e.stopPropagation(); } };
  return <section id={GROUP_DETAIL_ID} className="gb-detail" aria-labelledby="gb-detail-h" data-detail-open={place ? "true" : "false"}>
    <p className="gb-detail-eyebrow">Look closer</p>
    <h2 id="gb-detail-h" tabIndex={-1}>{place ? place.name : "Want to know more before you vote?"}</h2>
    {!place && <p className="gb-detail-hint">Tap a choice to see what it is, its Wayfind score and why it made the list. You stay on this page.</p>}
    <div className="gb-detail-tabs" role="group" aria-label="Choose which one to look at">
      {places.map((p, i) => <button type="button" key={p.id} className={`gb-detail-tab${p.id === detailId ? " is-on" : ""}`} aria-pressed={p.id === detailId} onClick={() => onPick(p.id)}>
        <small>{p.id === plan.originalPlaceId ? "Their pick" : `Option ${i + 1}`}</small><span>{p.name}</span>
      </button>)}
    </div>
    {place && <>
      <div className="gb-detail-body">
        <div className="gb-detail-card" onClickCapture={stay}>{PlaceCard({ place })}{staleFactsNote(place, plan.timeZone)}</div>
        <div className="gb-detail-info">
          {facts.length > 0 && <dl className="gb-detail-facts">{facts.map(([label, value]) => <div key={label}><dt>{label}</dt><dd>{value}</dd></div>)}</dl>}
          {why && <div className="gb-detail-why"><h3>Why it made the list</h3><p>{why}</p></div>}
          {place.placeUrl && !place.unavailable && <a className="gb-detail-full" href={place.placeUrl} target="_blank" rel="noopener">See the full Wayfind page (opens in a new tab)</a>}
        </div>
      </div>
      <div className="gb-detail-actions">
        {!place.unavailable && <button type="button" className={`gb-vote${voted ? " is-on" : ""}`} aria-pressed={voted} onClick={() => onVote(place.id)}>{voted ? "This is your vote. Back to voting" : place.kind === "experience" ? "Vote for this tour" : "Vote for this place"}</button>}
        <button type="button" className="gb-detail-back" onClick={onBack}><span aria-hidden="true">↑</span> Back to voting</button>
      </div>
    </>}
  </section>;
}

export const GROUP_DETAIL_CSS = `
.gb-step,.gb-detail{scroll-margin-top:84px}
.gb-more{min-height:44px;border:0;background:transparent;color:${C.accent};font:inherit;font-size:14px;font-weight:800;cursor:pointer;border-radius:12px;padding:6px 10px;text-decoration:underline;text-underline-offset:3px}
.gb-more:focus-visible,.gb-detail-tab:focus-visible,.gb-detail-back:focus-visible,.gb-detail-full:focus-visible,.gb-detail h2:focus-visible{outline:2px solid ${C.accent};outline-offset:2px}
.gb-card-tap{cursor:pointer}
.gb-detail{margin:26px 0 0;padding:18px 16px 16px;border:1px solid #2C2C2C;border-radius:20px;background:#111;box-sizing:border-box}
.gb-detail-eyebrow{margin:0 0 4px;font-size:12px;font-weight:900;letter-spacing:.14em;text-transform:uppercase;color:${C.accent}}
.gb-detail h2{margin:0 0 10px;font-size:clamp(20px,5vw,28px);line-height:1.15;color:${C.text};outline-offset:4px}
.gb-detail-hint{margin:0 0 12px;font-size:14px;line-height:1.5;color:${C.muted}}
.gb-detail-tabs{display:flex;gap:8px;overflow-x:auto;padding:2px 2px 10px;margin:0 -2px;scrollbar-width:thin;-webkit-overflow-scrolling:touch}
.gb-detail-tab{flex:0 0 auto;max-width:200px;min-height:48px;display:flex;flex-direction:column;align-items:flex-start;gap:1px;padding:7px 12px;border:1px solid #2C2C2C;border-radius:14px;background:#181818;color:${C.text};font:inherit;text-align:left;cursor:pointer}
.gb-detail-tab small{font-size:10px;font-weight:900;letter-spacing:.1em;text-transform:uppercase;color:${C.muted}}
.gb-detail-tab span{font-size:13px;font-weight:800;max-width:100%;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gb-detail-tab.is-on{border-color:${C.accent};box-shadow:0 0 0 1px ${C.accent}}.gb-detail-tab.is-on small{color:${C.accent}}
.gb-detail-body{display:grid;grid-template-columns:minmax(0,1fr);gap:14px;margin-top:4px}
.gb-detail-card,.gb-detail-info{min-width:0}
.gb-detail-facts{margin:0;display:grid;gap:0;border:1px solid #2C2C2C;border-radius:14px;overflow:hidden}
.gb-detail-facts>div{display:grid;grid-template-columns:110px minmax(0,1fr);gap:10px;padding:10px 12px;border-top:1px solid #232323}.gb-detail-facts>div:first-child{border-top:0}
.gb-detail-facts dt{font-size:12px;font-weight:800;color:${C.muted}}.gb-detail-facts dd{margin:0;font-size:14px;line-height:1.45;font-weight:700;color:${C.text};overflow-wrap:anywhere}
.gb-detail-why{margin-top:14px}.gb-detail-why h3{margin:0 0 4px;font-size:14px;font-weight:900;color:${C.text}}.gb-detail-why p{margin:0;font-size:14px;line-height:1.55;color:${C.light}}
.gb-detail-full{display:inline-block;margin-top:14px;font-size:14px;font-weight:800;color:${C.accent};text-underline-offset:3px}
.gb-detail-actions{display:grid;gap:10px;margin-top:16px}
.gb-detail-actions .gb-vote{width:100%}
.gb-detail-back{min-height:48px;width:100%;border:1px solid #3a3a3a;border-radius:999px;background:#1b1b1b;color:${C.text};font:inherit;font-size:15px;font-weight:800;cursor:pointer}
@media (min-width:900px){
.gb-detail{width:min(920px,calc(100vw - 64px));position:relative;left:50%;margin-left:calc(min(920px,calc(100vw - 64px)) / -2);padding:26px 28px 24px}
.gb-detail-tabs{flex-wrap:wrap;overflow:visible}
.gb-detail-body{grid-template-columns:minmax(0,400px) minmax(0,1fr);gap:28px;align-items:start}
.gb-detail-facts dd{font-size:15px}.gb-detail-why p{font-size:15px}
.gb-detail-actions{grid-template-columns:minmax(0,1fr) minmax(0,1fr)}
}`;
