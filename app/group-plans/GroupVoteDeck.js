"use client";
import { useEffect, useRef, useState } from "react";
import { cardDisplayPhoto, explicitCardPhoto } from "../../lib/cardPhotoRequest.js";
import SafeImg from "../components/SafeImg.js";

// The share menu's "Less chat. More plans." deck, carried into Group Vote
// (owner, 2026-12-11: "The share, the look looks amazing ... I want to carry
// that more forward ... between choosing the places ... really premium").
// Same palette as app/components/shareIntentSheet.js: near-black cards, cream
// type, Wayfind orange for the front card. Card positions are CSS keyed on
// data-slot (no inline transforms), so the stack animates with CSS only and
// prefers-reduced-motion turns every movement off.
const ORANGE = "#FF7A1A", CREAM = "#F6F3EC", GREY = "#A8A8A8", INK = "#0A0A0A", CARD = "#151515";

export const GROUP_DECK_CSS = `
.gd-hero{position:relative;margin:2px 0 18px;padding:18px 16px 16px;border:1px solid #2A2A2A;border-radius:20px;background:radial-gradient(120% 90% at 100% 0%,rgba(255,122,26,.16),rgba(255,122,26,0) 55%),#0D0D0D;overflow:hidden}
.gd-pill{display:inline-flex;align-items:center;gap:7px;padding:6px 12px;border:1px solid #4A3320;border-radius:999px;color:${ORANGE};font-size:11px;font-weight:800;letter-spacing:1.6px;text-transform:uppercase;white-space:nowrap}
.gd-pill i{display:block;width:6px;height:6px;border-radius:50%;background:${ORANGE}}
.gd-h{margin:14px 0 0;font-size:clamp(32px,10.5vw,44px);font-weight:800;letter-spacing:-1.5px;line-height:1;color:${CREAM}}
.gd-h b{display:block;color:${ORANGE};font-weight:800}
.gd-sub{margin:10px 0 0;font-size:15px;font-weight:500;line-height:1.4;color:${GREY}}
.gd-from{margin:10px 0 0;font-size:13px;font-weight:700;color:${CREAM}}.gd-from span{color:${GREY};font-weight:600}
.gd-ai{display:flex;gap:10px;align-items:flex-start;margin:0 0 14px;padding:12px 14px;border:1px solid #4A3320;border-radius:16px;background:linear-gradient(120deg,rgba(255,122,26,.13),${CARD} 70%);color:${CREAM};font-size:14px;line-height:1.45}
.gd-ai strong{display:block;color:${ORANGE};font-size:11px;letter-spacing:1.2px;text-transform:uppercase;margin-bottom:2px}
.gd-ai-mark{flex:none;display:grid;place-items:center;width:30px;height:30px;border-radius:9px;background:${INK};color:${ORANGE};font-size:15px;font-weight:900}
.gd-deck{position:relative;height:300px;margin:4px 0 8px;touch-action:pan-y;-webkit-user-select:none;user-select:none;outline:none}
.gd-card{position:absolute;top:0;left:50%;width:64%;max-width:280px;height:288px;margin:0;transform-origin:50% 100%;box-sizing:border-box;display:flex;flex-direction:column;padding:0;border:1px solid #333;border-radius:18px;background:${CARD};color:${CREAM};text-align:left;font:inherit;cursor:pointer;overflow:hidden;-webkit-tap-highlight-color:transparent;will-change:transform;transition:transform .45s cubic-bezier(.2,.8,.2,1),border-color .3s ease,opacity .3s ease,box-shadow .3s ease}
.gd-card[data-slot="front"]{transform:translateX(-50%) rotate(0deg) scale(1);z-index:4;border-color:${ORANGE};box-shadow:0 16px 34px rgba(0,0,0,.6),0 0 0 1px ${ORANGE}}
.gd-card[data-slot="left"]{transform:translateX(-74%) translateY(10px) rotate(-7deg) scale(.88);z-index:3;opacity:.92;box-shadow:0 8px 20px rgba(0,0,0,.5)}
.gd-card[data-slot="right"]{transform:translateX(-26%) translateY(10px) rotate(7deg) scale(.88);z-index:3;opacity:.92;box-shadow:0 8px 20px rgba(0,0,0,.5)}
.gd-card[data-slot="stack"]{transform:translateX(-50%) translateY(14px) scale(.82);z-index:1;opacity:0;pointer-events:none}
.gd-photo{position:relative;display:block;flex:none;height:150px;background:#0B0B0B;overflow:hidden}.gd-photo img{display:block;width:100%;height:100%;object-fit:cover}
.gd-photo-blank{display:grid;place-items:center;height:100%;font-size:46px;font-weight:900;color:#3A3A3A}
.gd-tag{position:absolute;left:10px;top:10px;padding:4px 9px;border-radius:99px;background:${ORANGE};color:${INK};font-size:10px;font-weight:900;letter-spacing:.6px;text-transform:uppercase}
.gd-tag.is-alt{background:#232323;color:${CREAM}}
.gd-score{position:absolute;right:10px;bottom:10px;padding:3px 9px;border-radius:99px;background:rgba(10,10,10,.82);color:#4ADE80;font-size:13px;font-weight:900}
.gd-body{display:flex;flex-direction:column;gap:4px;padding:11px 13px 12px;min-height:0;flex:1}
.gd-body strong{font-size:18px;font-weight:900;letter-spacing:-.4px;line-height:1.12;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.gd-meta{font-size:12px;color:${GREY};text-transform:capitalize;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gd-why{font-size:12px;line-height:1.35;color:#FDBA74;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.gd-credit{margin-top:auto;font:var(--wf-photo-credit-font);color:#6B6B6B;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.gd-dots{display:flex;justify-content:center;gap:6px;margin:2px 0 6px}.gd-dots span{display:block;width:6px;height:6px;border-radius:50%;background:#3A3A3A;transition:background-color .3s ease,width .3s ease}.gd-dots span[data-on="1"]{background:${ORANGE};width:18px;border-radius:99px}
.gd-hint{margin:0 0 4px;text-align:center;font-size:12px;color:${GREY}}
.gd-title{display:grid;gap:6px;margin:0}.gd-title input{font:inherit;font-size:17px;font-weight:800;width:100%;min-width:0;border:1px solid #333;border-radius:14px;background:${CARD};color:${CREAM};padding:13px 14px}
.gd-title input:focus{outline:2px solid ${ORANGE};outline-offset:1px}
.gq .gq-card{background:${CARD};border-color:#2C2C2C;border-radius:17px}.gq .gq-card.is-on{border-color:${ORANGE};box-shadow:0 0 0 1px ${ORANGE},0 10px 24px rgba(0,0,0,.45)}
.gq .gq-card.is-on .gq-check{background:${ORANGE};border-color:${ORANGE};color:${INK}}.gq .gq-orig{background:${ORANGE};color:${INK}}
.gq-why{display:block;padding:0 12px 10px;font-size:12px;line-height:1.35;color:#FDBA74}
.gq-send{background:${ORANGE}!important;border-color:${ORANGE}!important;color:${INK}!important}
@media (min-width:900px){.gd-deck{height:404px;margin:10px 0 10px}.gd-card{width:340px;max-width:340px;height:388px}.gd-photo{height:214px}.gd-body{padding:14px 16px 14px}.gd-body strong{font-size:21px}.gd-meta,.gd-why{font-size:13px}.gd-card[data-slot="left"]{transform:translateX(-88%) translateY(12px) rotate(-7deg) scale(.88)}.gd-card[data-slot="right"]{transform:translateX(-12%) translateY(12px) rotate(7deg) scale(.88)}}
@media (prefers-reduced-motion:reduce){.gd-card,.gd-dots span{transition:none!important}}
`;

const score10 = (s) => (Number.isFinite(s) ? (s > 10 ? (s / 10).toFixed(1) : Number(s).toFixed(1)) : null);

/** The top of every Group Vote step: the share sheet's two-tone headline. */
export function GroupDeckHero({ pill = "Group Vote", line1 = "Less chat.", line2 = "More plans.", sub = "", from = "" }) {
  return <header className="gd-hero">
    <span className="gd-pill"><i aria-hidden="true" />{pill}</span>
    <h1 className="gd-h">{line1}<b>{line2}</b></h1>
    {sub ? <p className="gd-sub">{sub}</p> : null}
    {from ? <p className="gd-from"><span>From </span>{from}</p> : null}
  </header>;
}

function slotFor(i, front, n) {
  if (i === front) return "front";
  if (n > 1 && i === (front + n - 1) % n) return "left";
  if (n > 1 && i === (front + 1) % n) return "right";
  return "stack";
}

/**
 * The picks as a stacked deck: the front card full size in orange, the next
 * and previous tucked behind at an angle. Swipe, arrow keys or a tap on a
 * tucked card brings it to the front. Read-only: picking happens in the rail.
 */
// A bare <img src="/api/photo?place="> is a 404 for a stored Google photo.
// SafeImg sends that URL through the credited card lane (the same one every
// other card uses) and upgrades a Viator or partner image URL in place.
// A real miss keeps the letter tile.
export function GroupVotePhoto({ src, name, blankClass }) {
  const [broken, setBroken] = useState(false);
  if (!src || broken) return <span className={blankClass} aria-hidden="true">{String(name || "?").slice(0, 1)}</span>;
  return <SafeImg src={src} alt="" loading="lazy" decoding="async" onError={() => setBroken(true)} style={{ display: "block", width: "100%", height: "100%", objectFit: "cover" }} />;
}

export function LineupDeck({ items = [], placeId = "", why = {}, label = "Your group's choices" }) {
  const n = items.length;
  const [front, setFront] = useState(0);
  const down = useRef(null), swiped = useRef(false);
  useEffect(() => { if (front >= n) setFront(0); }, [n, front]);
  if (!n) return null;
  const go = (d) => setFront((f) => (f + d + n) % n);
  return <div>
    <div className="gd-deck" role="group" aria-roledescription="carousel" aria-label={`${label}. Swipe or use the arrow keys.`} tabIndex={0}
      onKeyDown={(e) => { if (e.key === "ArrowRight") { e.preventDefault(); go(1); } else if (e.key === "ArrowLeft") { e.preventDefault(); go(-1); } }}
      onPointerDown={(e) => { down.current = e.clientX; swiped.current = false; }}
      onPointerUp={(e) => { if (down.current == null) return; const dx = e.clientX - down.current; down.current = null; if (Math.abs(dx) > 36) { swiped.current = true; go(dx < 0 ? 1 : -1); } }}
      onPointerCancel={() => { down.current = null; }}>
      {items.map((item, i) => {
        const own = explicitCardPhoto(item);
        const photo = cardDisplayPhoto(item);
        const slot = slotFor(i, front, n);
        const kind = item.kind === "experience" ? "Tour" : String(item.category || "").replace(/_/g, " ");
        const s = score10(item.score);
        return <button type="button" key={item.id} className="gd-card" data-slot={slot} aria-hidden={slot === "stack" ? "true" : undefined} tabIndex={slot === "front" ? 0 : -1}
          aria-label={`${i + 1} of ${n}: ${item.name}`}
          onClick={() => { if (swiped.current) { swiped.current = false; return; } if (slot !== "front") setFront(i); }}>
          <span className="gd-photo"><GroupVotePhoto src={photo} name={item.name} blankClass="gd-photo-blank" />
            {item.id === placeId ? <span className="gd-tag">Your pick</span> : <span className="gd-tag is-alt">Option {i + 1}</span>}
            {s ? <span className="gd-score" aria-label={`Wayfind score ${s}`}>{s}</span> : null}
          </span>
          <span className="gd-body"><strong>{item.name}</strong>
            <span className="gd-meta">{[kind, cityLabel(item.city)].filter(Boolean).join(" · ")}</span>
            {why[item.id] ? <span className="gd-why">{why[item.id]}</span> : null}
            {own && item.photoAttr ? <span className="gd-credit">{item.photoAttr}</span> : null}
          </span>
        </button>;
      })}
    </div>
    {n > 1 ? <div className="gd-dots" aria-hidden="true">{items.map((it, i) => <span key={it.id} data-on={i === front ? "1" : "0"} />)}</div> : null}
    {n > 1 ? <p className="gd-hint">Swipe to see each choice</p> : null}
  </div>;
}
function cityLabel(city) { const c = String(city || "").trim(); return !c || /^[a-z0-9]+(?:-[a-z0-9]+)+$/.test(c) ? "" : c; }
