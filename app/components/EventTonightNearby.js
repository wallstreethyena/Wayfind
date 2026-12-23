// "More near here tonight" (owner, voice 2026-12-23): up to three real next
// steps for the same day or evening, right under an event's When and Where.
// Built by lib/eventTonightNearby.js; this file only draws it.
//
// Layout: a short stacked list, so all three show on a phone without a swipe.
// Each pick is one card: photo on the left, name, what it is, where. The whole
// card opens the pick's Wayfind page (a stretched link), and an event that
// sells through an approved partner keeps its own small tracked ticket button.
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
.wf-tonight{margin:18px 0 4px;min-width:0}
.wf-tonight h2{margin:0 0 10px;font-size:18px;line-height:1.3;font-weight:800;color:#FFFFFF}
.wf-tn-list{list-style:none;margin:0;padding:0;display:grid;gap:10px}
.wf-tn-card{position:relative;display:flex;gap:12px;align-items:stretch;min-height:96px;padding:8px;border-radius:14px;background:rgba(255,255,255,.05);border:1px solid rgba(255,255,255,.12)}
.wf-tn-card:hover{background:rgba(255,255,255,.08)}
.wf-tn-thumb{position:relative;flex:0 0 96px;width:96px;height:96px;border-radius:10px;overflow:hidden;background:#161B22}
.wf-tn-thumb img{display:block;width:100%;height:100%;object-fit:cover}
.wf-tn-thumb [data-card-photo-credit]{justify-content:flex-end}
.wf-tn-credit{position:absolute;right:4px;bottom:3px;left:4px;z-index:8;text-align:right;color:rgba(255,255,255,.72);text-shadow:0 1px 2px rgba(0,0,0,.75);font-size:9.5px;line-height:12px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;pointer-events:none}
.wf-tn-body{min-width:0;display:flex;flex-direction:column;justify-content:center;gap:3px;flex:1}
.wf-tn-name{font-size:15.5px;line-height:1.3;font-weight:800;color:#F8FAFC;text-decoration:none;display:-webkit-box;-webkit-line-clamp:2;-webkit-box-orient:vertical;overflow:hidden}
.wf-tn-name::after{content:"";position:absolute;inset:0;z-index:1;border-radius:14px}
.wf-tn-name:focus-visible{outline:none}
.wf-tn-name:focus-visible::after{outline:2px solid #FACC15;outline-offset:2px}
.wf-tn-line{font-size:13px;line-height:1.35;color:#E2E8F0;font-weight:600}
.wf-tn-area{font-size:12.5px;line-height:1.35;color:#94A3B8}
.wf-tn-score{color:#FACC15;font-weight:700}
.wf-tn-ticket{position:relative;z-index:2;align-self:flex-start;margin-top:4px;display:inline-flex;align-items:center;min-height:36px;padding:0 14px;border-radius:999px;background:#FACC15;color:#111827;font-size:13.5px;font-weight:800;text-decoration:none}
.wf-tn-ticket:hover{background:#FDE047}
.wf-tn-ticket:focus-visible{outline:2px solid #FFFFFF;outline-offset:2px}
.wf-tn-more{display:inline-flex;align-items:center;min-height:44px;margin-top:4px;color:#FDBA74;font-size:14px;font-weight:800;text-decoration:none}
.wf-tn-more:hover{text-decoration:underline}
`;

export default function EventTonightNearby({ row, pageType = "florida_event", slug = "" }) {
  const picks = row && Array.isArray(row.picks) ? row.picks.filter(Boolean) : [];
  if (!picks.length) return null;
  return (
    <section className="wf-tonight" aria-labelledby="wf-tonight-h" data-event-tonight={picks.length} data-event-tonight-page={pageType} data-event-tonight-slug={String(slug || "").slice(0, 120)}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <h2 id="wf-tonight-h">{row.heading}</h2>
      <ul className="wf-tn-list">
        {picks.map((p, i) => (
          <li key={p.kind + ":" + p.id} className="wf-tn-card" data-tonight-kind={p.kind} data-tonight-position={i + 1}>
            <div className="wf-tn-thumb">
              {p.kind === "place"
                ? <CardPhoto src={p.photo.src} alt={p.photo.alt || ""} loading="lazy" decoding="async" width="96" height="96" fallbackCategory={p.line} style={{ objectFit: "cover" }} />
                : <img src={p.photo.src} alt={p.photo.alt || ""} loading="lazy" decoding="async" width="96" height="96" />}
              {p.kind === "event" && p.photo.credit ? <span className="wf-tn-credit" data-tonight-credit="">Photo: {p.photo.credit}</span> : null}
            </div>
            <div className="wf-tn-body">
              <a className="wf-tn-name" href={p.href} data-tonight-pick={p.kind} data-tonight-position={i + 1}>{p.name}</a>
              {p.line ? <span className="wf-tn-line">{p.line}</span> : null}
              <span className="wf-tn-area">
                {p.area}
                {p.score ? <>{p.area ? " · " : ""}<span className="wf-tn-score">{p.score}</span></> : null}
              </span>
              {p.ticket ? (
                <a className="wf-tn-ticket" href={p.ticket.href} target="_blank" rel="sponsored nofollow noopener"
                  data-tonight-ticket={p.kind} data-tonight-position={i + 1}
                  aria-label={"Tickets for " + p.name + " (opens the ticket seller)"}>
                  {p.ticket.label} ↗
                </a>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
      {row.more ? <a className="wf-tn-more" href={row.more.href} data-tonight-more="">{row.more.label} ›</a> : null}
      <EventTonightTracker />
      <CommerceClickBeacon surface={EVENT_TONIGHT_SURFACE} />
    </section>
  );
}
