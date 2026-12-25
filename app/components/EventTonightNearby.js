// "More near here tonight" (owner, voice 2026-12-23): up to three real next
// steps for the same day or evening, right under an event's When and Where.
// Built by lib/eventTonightNearby.js; this file only draws it.
//
// Look (owner 2026-12-24: "this does not feel like it flows very well with the
// site, image 2 looks better"): the same card as "Things to book nearby"
// (app/components/ChristmasTicketCard.js): red card art, gold outline, photo on
// top at 16:9, a chip, the name, a pin line, then a footer pinned to the
// bottom. One swipe rail: one card and the edge of the next on a phone, three
// side by side on a computer. Every card's footer is the same two fixed slots
// (the button, then the score or partner line), so the buttons always line up
// (owner 2026-12-24: "make sure the buttons are aligned always"; locked by
// scripts/test-card-rail-alignment.mjs). The whole card opens the pick's
// Wayfind page (a stretched link); an event that sells through an approved
// partner shows its own tracked ticket button in the button slot instead.
// No rank numbers and no badges on the photos. The photo credit sits on the
// photo's bottom right. Photos load lazily, after the event's own photo, so
// this row never competes with the page's main image.
// Taps are measured by EventTonightTracker (event_tonight_seen and
// event_tonight_tap in PostHog). No row means nothing renders.
import CardPhoto from "./CardPhoto.js";
import CommerceClickBeacon from "./CommerceClickBeacon.js";
import EventTonightTracker from "./EventTonightTracker.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { EVENT_TONIGHT_SURFACE } from "../../lib/eventTonightNearby.js";

const CSS = `
.wf-tonight{margin:18px 0 6px;min-width:0}
.wf-tonight h2{margin:0 0 10px;font-size:19px;line-height:1.3;font-weight:800;color:#FFFFFF}
.wf-tn-list{list-style:none;margin:0 -2px;padding:2px 2px 8px;display:grid;grid-auto-flow:column;grid-auto-columns:minmax(232px,calc((100% - 24px) / 3));gap:12px;align-items:stretch;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
@media(max-width:719px){.wf-tn-list{grid-auto-columns:min(80vw,300px)}}
.wf-tn-card{position:relative;display:flex;flex-direction:column;min-width:0;height:100%;scroll-snap-align:start;overflow:hidden;color:#FFF6F0;background:#5A0712 url(/christmas/card-bg-640.webp?v=3) right top/auto 100% no-repeat;border:1px solid rgba(232,180,138,.9);border-radius:16px;box-shadow:0 10px 26px rgba(40,2,8,.55),0 0 14px rgba(192,16,42,.28)}
@media(min-resolution:1.5dppx){.wf-tn-card{background-image:url(/christmas/card-bg-1100.webp?v=3)}}
.wf-tn-card,.wf-tn-card *,.wf-tn-card *::before,.wf-tn-card *::after{box-sizing:border-box}
.wf-tn-thumb{position:relative;flex:0 0 auto;width:100%;aspect-ratio:16/9;background:#3A0510;border-bottom:1px solid rgba(232,180,138,.85);overflow:hidden}
.wf-tn-thumb img{position:absolute;inset:0;display:block;width:100%;height:100%;object-fit:cover}
.wf-tn-thumb [data-card-photo-credit]{justify-content:flex-end}
.wf-tn-credit{position:absolute;right:4px;bottom:3px;left:4px;z-index:8;text-align:right;color:rgba(255,255,255,.72);text-shadow:0 1px 2px rgba(0,0,0,.75);font-size:9.5px;line-height:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.wf-tn-body{flex:1 1 auto;min-width:0;display:flex;flex-direction:column;gap:5px;padding:10px 12px 12px}
.wf-tn-chip{align-self:flex-start;max-width:100%;padding:2px 8px;border-radius:999px;background:linear-gradient(180deg,#4A0610,#33040B);border:1px solid #E8B48A;color:#FFE9DC;font-size:11px;font-weight:700;line-height:1.4;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wf-tn-card h3{margin:0;font-size:17px;line-height:1.25;font-weight:700;color:#FFF6F0;text-shadow:0 1px 3px rgba(40,0,6,.7);display:-webkit-box;-webkit-box-orient:vertical;-webkit-line-clamp:2;overflow:hidden;overflow-wrap:anywhere}
.wf-tn-name{color:inherit;text-decoration:none}
.wf-tn-name::after{content:"";position:absolute;inset:0;z-index:1;border-radius:16px}
.wf-tn-name:focus-visible{outline:none}
.wf-tn-name:focus-visible::after{outline:2px solid #FFD9AE;outline-offset:-3px}
.wf-tn-line{display:flex;align-items:center;gap:6px;margin:0;font-size:13px;line-height:1.4;color:#F7DCCB;text-shadow:0 1px 2px rgba(40,0,6,.65);min-width:0}
.wf-tn-line>span{min-width:0;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}
.wf-tn-line svg{flex:0 0 auto;width:15px;height:15px}
.wf-tn-bottom{margin-top:auto;display:flex;flex-direction:column;align-items:stretch;gap:6px;width:100%;padding-top:8px}
.wf-tn-ticket,.wf-tn-go{position:relative;display:flex;align-items:center;justify-content:center;flex:0 0 56px;height:56px;width:100%;padding:6px 10px;border-radius:12px;font-size:15.5px;font-weight:800;line-height:1.2;text-align:center;text-decoration:none}
.wf-tn-ticket{z-index:2;background:linear-gradient(180deg,#FFE9B8,#F5C451);color:#4A0610;border:2px solid #E8B48A;box-shadow:0 4px 14px rgba(245,196,81,.3)}
.wf-tn-ticket:hover{filter:brightness(1.04)}
.wf-tn-ticket:focus-visible{outline:2px solid #FFD9AE;outline-offset:2px}
.wf-tn-go{background:rgba(34,2,8,.42);color:#FFE9DC;border:2px solid rgba(232,180,138,.75)}
.wf-tn-card:hover .wf-tn-go{background:rgba(34,2,8,.6)}
.wf-tn-meta{display:flex;align-items:center;justify-content:center;flex:0 0 22px;height:22px;margin:0;font-size:13px;line-height:22px;color:#E9C3B0;text-align:center;white-space:nowrap;overflow:hidden}
.wf-tn-score{color:#FFD24A;font-weight:800}
.wf-tn-more{display:inline-flex;align-items:center;min-height:44px;margin-top:4px;color:#FDBA74;font-size:14px;font-weight:800;text-decoration:none}
.wf-tn-more:hover{text-decoration:underline}
`;

const ICON = { fill: "none", stroke: "#E9C3B0", strokeWidth: 1.5, strokeLinecap: "round", strokeLinejoin: "round", "aria-hidden": true };

export default function EventTonightNearby({ row, pageType = "florida_event", slug = "" }) {
  const picks = row && Array.isArray(row.picks) ? row.picks.filter(Boolean) : [];
  if (!picks.length) return null;
  return (
    <section className="wf-tonight" aria-labelledby="wf-tonight-h" data-event-tonight={picks.length} data-event-tonight-page={pageType} data-event-tonight-slug={String(slug || "").slice(0, 120)}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <h2 id="wf-tonight-h">{row.heading}</h2>
      <ul className="wf-tn-list" data-card-rail={picks.length}>
        {picks.map((p, i) => {
          const chip = p.chip || p.line || (p.kind === "place" ? "Nearby place" : "Event");
          const when = p.kind === "event" && p.when ? p.when : "";
          return (
            <li key={p.kind + ":" + p.id} className="wf-tn-card" data-tonight-kind={p.kind} data-tonight-position={i + 1}>
              <div className="wf-tn-thumb">
                {p.kind === "place"
                  ? <CardPhoto src={p.photo.src} alt={p.photo.alt || ""} loading="lazy" decoding="async" width="400" height="225" fallbackCategory={chip} style={{ objectFit: "cover" }} />
                  : <img src={p.photo.src} alt={p.photo.alt || ""} loading="lazy" decoding="async" width="400" height="225" />}
                {p.kind === "event" && p.photo.credit ? <span className="wf-tn-credit" data-tonight-credit="">Photo: {p.photo.credit}</span> : null}
              </div>
              <div className="wf-tn-body">
                <span className="wf-tn-chip">{chip}</span>
                <h3><a className="wf-tn-name" href={p.href} data-tonight-pick={p.kind} data-tonight-position={i + 1}>{p.name}</a></h3>
                {when ? (
                  <p className="wf-tn-line">
                    <svg viewBox="0 0 16 16" {...ICON}><circle cx="8" cy="8" r="6.2" /><path d="M8 4.6V8l2.3 1.5" /></svg>
                    <span>{when}</span>
                  </p>
                ) : null}
                {p.area ? (
                  <p className="wf-tn-line">
                    <svg viewBox="0 0 16 16" {...ICON}><path d="M8 14.5s4.5-4 4.5-7.5a4.5 4.5 0 1 0-9 0c0 3.5 4.5 7.5 4.5 7.5z" /><circle cx="8" cy="7" r="1.6" /></svg>
                    <span>{p.area}</span>
                  </p>
                ) : null}
                <div className="wf-tn-bottom" data-card-bottom="">
                  {p.ticket ? (
                    <a className="wf-tn-ticket" href={p.ticket.href} target="_blank" rel="sponsored nofollow noopener"
                      data-tonight-ticket={p.kind} data-tonight-position={i + 1}
                      aria-label={"Tickets for " + p.name + " (opens the ticket seller)"}>
                      Get Tickets ↗
                    </a>
                  ) : (
                    // The card's stretched link opens the page; this is its visible label.
                    <span className="wf-tn-go" aria-hidden="true">{p.kind === "place" ? "See the spot" : "See the event"}</span>
                  )}
                  <p className="wf-tn-meta">
                    {p.score ? <span className="wf-tn-score">{p.score}</span> : p.ticket ? "Tickets at Wayfind's partner" : "Details on Wayfind"}
                  </p>
                </div>
              </div>
            </li>
          );
        })}
      </ul>
      {row.more ? <a className="wf-tn-more" href={row.more.href} data-tonight-more="">{row.more.label} ›</a> : null}
      <EventTonightTracker />
      <CommerceClickBeacon surface={EVENT_TONIGHT_SURFACE} />
    </section>
  );
}
