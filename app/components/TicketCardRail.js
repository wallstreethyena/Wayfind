// One swipe rail of TicketCards (owner 2026-12-24: "make sure the buttons are
// aligned always" and "it all needs to fit in one horizontal rail").
// Phones get one card and the edge of the next, wider screens show three side
// by side. Every card in the rail reserves the same footer slots
// (ticketCardSlots), so the main button, the price line, the partner line and
// the Save / Remind me / Ask someone row sit on the same line in every card.
// Used by "Things to book nearby" and "Coming up near ..." on event pages.
// Locked by scripts/test-card-rail-alignment.mjs.
import { TicketCard, TicketCardStyles } from "./ChristmasTicketCard.js";
import { ticketCardSlots } from "../../lib/ticketCardSlots.js";
import { styleHtml } from "../../lib/styleHtml.js";

export const TICKET_RAIL_CSS = `
.wf-card-rail .xm-card:target{scroll-margin-top:6rem;outline:2px solid currentColor;outline-offset:-2px}
.wf-card-rail{display:grid;grid-auto-flow:column;grid-auto-columns:minmax(232px,calc((100% - 24px) / 3));gap:12px;align-items:stretch;overflow-x:auto;overscroll-behavior-x:contain;scroll-snap-type:x mandatory;padding:2px 2px 8px;margin:0 -2px;-webkit-overflow-scrolling:touch;scrollbar-width:thin}
.wf-card-rail>div{scroll-snap-align:start;min-width:0;display:flex}
.wf-card-rail>div>.xm-card{width:100%}
@media(max-width:719px){.wf-card-rail{grid-auto-columns:min(80vw,300px)}}
`;

export default function TicketCardRail({
  rows, idPrefix = "np-", surface, sharePath = "https://www.gowayfind.com/christmas-in-florida",
  chrome = { eventPage: "Event page" }, priorityFirst = false, label = "",
}) {
  const list = Array.isArray(rows) ? rows.filter(Boolean) : [];
  if (!list.length) return null;
  const slots = ticketCardSlots(list);
  return (
    <>
      <TicketCardStyles />
      <style dangerouslySetInnerHTML={styleHtml(TICKET_RAIL_CSS)} />
      <div className="wf-card-rail" role="list" {...(label ? { "aria-label": label } : {})} data-card-rail={list.length}>
        {list.map((row, i) => (
          <div key={row.id} role="listitem">
            <TicketCard
              row={row}
              priority={priorityFirst && i === 0}
              chrome={chrome}
              idPrefix={idPrefix}
              headingLevel={3}
              surface={surface}
              sharePath={sharePath}
              slots={slots}
            />
          </div>
        ))}
      </div>
    </>
  );
}
