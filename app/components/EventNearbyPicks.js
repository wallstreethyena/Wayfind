// "Things to book nearby" (owner 2026-12-11): up to three picks from the
// approved ticket partners on every event page, built by
// lib/eventNearbyPicks.js from the SAME rows as the Christmas page's ticket
// cards, and drawn with that page's one TicketCard so the look is the one the
// owner approved (photo on top, uniform size, one buy button). No picks means
// no section, never a thin or empty one.
//
// Phones get a swipe row (one card and the edge of the next, so it is clear
// there are more); wider screens show the three side by side. The section's
// own line says a free event is free and the picks are separate things to book.
import { TicketCard, TicketCardStyles } from "./ChristmasTicketCard.js";
import { ticketCardSlots } from "../../lib/ticketCardSlots.js";
import CommerceClickBeacon from "./CommerceClickBeacon.js";
import { styleHtml } from "../../lib/styleHtml.js";
import { EVENT_NEARBY_HEADING, EVENT_NEARBY_SURFACE, eventNearbyIntro } from "../../lib/eventNearbyPicks.js";

const CSS = `
.wf-nearby-picks{margin:4px 0 24px;min-width:0}
.wf-nearby-picks h2{margin:0 0 4px;font-size:19px;line-height:1.3;font-weight:800;color:#FFFFFF}
.wf-nearby-picks .wf-np-intro{margin:0 0 12px;font-size:14px;line-height:1.5;color:#C9D1D9}
.wf-np-intro a{color:inherit;text-underline-offset:3px;font-weight:700}
.wf-np-row .xm-card:target{scroll-margin-top:6rem;outline:2px solid currentColor;outline-offset:-2px}
.wf-np-row{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(232px,calc((100% - 24px) / 3));gap:12px;align-items:stretch;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;padding:2px 2px 8px;margin:0 -2px;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
.wf-np-row>div{scroll-snap-align:start;min-width:0;display:flex}
.wf-np-row>div>.xm-card{width:100%}
@media(max-width:719px){.wf-np-row{grid-auto-columns:min(80vw,300px)}}
`;

// "Still happening near you" (owner rule 2026-12-16) reuses this section on
// ended, called off and sold out pages: same cards, its own heading, intro
// and click surface (lib/eventNearbyPicks.js endedEventStillOn).
// On an ended, called off or sold out page these cards are the first thing on
// the phone screen, and the first card's red background (a CSS image) is the
// largest thing painted, so it is what Google times as LCP. A CSS background is
// fetched at low priority behind the page's scripts: in a 4x slowed phone test
// the 8 KB file finished around 2.3 to 2.5 s though the text painted at 1.3 s.
// Ended pages therefore preload that background at high priority (the same two
// files the card CSS picks: 640 on 1x screens, 1100 at 1.5x and up) and load
// the first card's photo eagerly. Pages where this row sits lower down keep the
// default, so it never competes with their own hero photo.
export const ENDED_TOP_PLACEMENT = "ended_top";
export const XM_CARD_BG_SRCSET = "/christmas/card-bg-640.webp?v=3 1x, /christmas/card-bg-1100.webp?v=3 1.5x";

export default function EventNearbyPicks({ picks, eventName = "", isFree = false, placement = "top", heading = EVENT_NEARBY_HEADING, intro = null, surface = EVENT_NEARBY_SURFACE }) {
  const rows = Array.isArray(picks) ? picks.filter(Boolean) : [];
  if (!rows.length) return null;
  const sameDay = intro ? null : rows.find((row) => row.sharedDate && row.distMi <= 15);
  const firstOnScreen = placement === ENDED_TOP_PLACEMENT;
  // Every card reserves the same footer slots, so buttons line up (owner 2026-12-24).
  const slots = ticketCardSlots(rows);
  // A place page can carry two of these sections (tickets and tours), so the
  // heading id follows the section's own click surface and stays unique.
  const headingId = surface === EVENT_NEARBY_SURFACE ? "wf-nearby-picks-h"
    : "wf-nearby-picks-h-" + String(surface).replace(/[^a-z0-9_-]/gi, "");
  return (
    <section className="wf-nearby-picks" aria-labelledby={headingId} data-event-nearby-picks={rows.length} data-placement={placement} {...(isFree ? { "data-free-event": "" } : {})} {...(surface !== EVENT_NEARBY_SURFACE ? { "data-still-happening": rows.length } : {})}>
      {firstOnScreen ? <link rel="preload" as="image" imageSrcSet={XM_CARD_BG_SRCSET} fetchPriority="high" /> : null}
      <TicketCardStyles />
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <h2 id={headingId}>{heading}</h2>
      <p className="wf-np-intro">
        {intro || eventNearbyIntro({ name: eventName, isFree })}
        {sameDay ? <> Also on {sameDay.sharedDate}{" · "}
          <a href={"#np-" + sameDay.id}>{sameDay.name}</a>. Check times before booking.
        </> : null}
      </p>
      <div className="wf-np-row" role="list">
        {rows.map((row, i) => (
          <div key={row.id} role="listitem">
            <TicketCard
              row={row}
              priority={firstOnScreen && i === 0}
              chrome={{ eventPage: "Event page" }}
              idPrefix="np-"
              headingLevel={3}
              surface={surface}
              sharePath="https://www.gowayfind.com/christmas-in-florida"
              slots={slots}
            />
          </div>
        ))}
      </div>
      <CommerceClickBeacon surface={surface} />
    </section>
  );
}
