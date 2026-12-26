import { cachedEventStays } from "../../lib/eventStaysCached.js";
import { WF_PLACE_CARD_CSS } from "./css";
import EventStayCards from "./EventStayCards";
import StayNearbyBox from "./StayNearbyBox.js";
import { styleHtml } from "../../lib/styleHtml.js";

// The inventory's no-store reads stay inside a Data Cache boundary so they
// cannot switch the parent ISR event page to dynamic rendering at runtime. The
// wrapper lives in lib/eventStaysCached.js so the browser re-anchor route
// (app/api/events/venue-nearby) reads the same cache entry for the same point.
//
// ONE stay section per event page (owner 2026-12-24: "hotels twice ... this
// details page feels crowded"). When the page has a stay box (`box`, the props
// of <StayNearbyBox>), the hotel cards are drawn INSIDE that box, under its one
// heading, and the box's buttons shrink to one row. No cards (none nearby, or
// the inventory read failed) leaves the plain box, never an empty rail or an
// error line. docs/event-detail-page-standard.md.

function cardsCss(skipPlaceCardCss) {
  return (skipPlaceCardCss ? "" : `${WF_PLACE_CARD_CSS}`) + `
      .wf-event-stays{margin:18px 14px 12px;min-width:0}
      .wf-event-stays:not(:has(.wf-event-place-rail)){display:none}
    `;
}

export default async function EventStays({ lat, lng, venue, stayDates = null, skipPlaceCardCss = false, box = null }) {
  let found;
  try { found = await cachedEventStays(lat, lng); } catch { found = { places: [], unavailable: true }; }
  const places = Array.isArray(found?.places) ? found.places : [];
  const unavailable = Boolean(found?.unavailable);
  if (box) {
    const cards = !unavailable && places.length ? (
      <div className="wf-event-stays" aria-label={"Hotels near " + (venue || "the event")}>
        <style dangerouslySetInnerHTML={styleHtml(cardsCss(skipPlaceCardCss))} />
        <EventStayCards places={places} stayDates={stayDates} title="Hotels to compare" description={null} />
      </div>
    ) : null;
    return <StayNearbyBox {...box} cards={cards} sectionId="event-stays" sectionName="Nearby stays" />;
  }
  if (unavailable) return <p style={{ color: "#aab4c2", margin: "28px 0", lineHeight: 1.6 }}>Nearby stays are temporarily unavailable.</p>;
  if (!places.length) return null;
  return <section id="event-stays" data-event-section="Nearby stays" tabIndex={-1} className="wf-event-stays" aria-label="Stay near this event">
    <style dangerouslySetInnerHTML={styleHtml(cardsCss(skipPlaceCardCss))} />
    <EventStayCards places={places} stayDates={stayDates} />
  </section>;
}
