// "Coming up near <city>" near the bottom of /florida-events detail pages
// (live and ended). Owner 2026-12-24: the old "Related picks" text list with
// raw dates was "definitely not a good look". Upcoming events nearby now show
// as photo cards in the one TicketCard rail (TicketCardRail: same card as
// "Things to book nearby", buttons on the same line in every card, one swipe
// row), then the matching city guide as one link. Each event shows once per
// page (lib/eventRelatedPicks.js leaves out names the page already shows) and
// the nearby places list is gone: those places sit in the Where section and
// the tonight row. Nothing to show renders nothing.
import TicketCardRail from "./TicketCardRail.js";
import CommerceClickBeacon from "./CommerceClickBeacon.js";
import { EVENT_RELATED_SURFACE, eventRelatedHeading } from "../../lib/eventRelatedPicks.js";
import { styleHtml } from "../../lib/styleHtml.js";

const CSS = `
.wf-related{max-width:820px;margin:28px auto 8px;min-width:0}
.wf-related h2{margin:0 0 4px;font-size:19px;line-height:1.3;font-weight:800;color:#FFFFFF}
.wf-related-intro{margin:0 0 12px;font-size:14px;line-height:1.5;color:#C9D1D9}
.wf-related-guide{display:inline-flex;align-items:center;min-height:44px;margin-top:6px;color:#FDBA74;font-size:14.5px;font-weight:800;text-decoration:none}
.wf-related-guide:hover{text-decoration:underline}
`;

export default function EventRelatedPicks({ picks, city = "" }) {
  if (!picks) return null;
  const cards = Array.isArray(picks.cards) ? picks.cards.filter(Boolean) : [];
  const guide = picks.guide && picks.guide.href ? picks.guide : null;
  if (!cards.length && !guide) return null;
  const where = String(city || "").trim();
  return (
    <section className="wf-related" aria-labelledby="wf-related-picks-h" data-event-related-picks={cards.length} data-surface={EVENT_RELATED_SURFACE}>
      <style dangerouslySetInnerHTML={styleHtml(CSS)} />
      <h2 id="wf-related-picks-h">{eventRelatedHeading(where)}</h2>
      {cards.length ? <p className="wf-related-intro">Other events {where ? "near " + where : "nearby"}, each with its own dates and tickets.</p> : null}
      {cards.length ? <TicketCardRail rows={cards} idPrefix="rp-" surface={EVENT_RELATED_SURFACE} label={eventRelatedHeading(where)} /> : null}
      {guide ? <a className="wf-related-guide" href={guide.href} data-related-guide="">{guide.name} ›</a> : null}
      {cards.length ? <CommerceClickBeacon surface={EVENT_RELATED_SURFACE} /> : null}
    </section>
  );
}
