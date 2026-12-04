import { cachedEventStays } from "../../../lib/eventStaysCached.js";
import { WF_PLACE_CARD_CSS } from "../../components/css";
import EventStayCards from "../../components/EventStayCards";
import { styleHtml } from "../../../lib/styleHtml.js";

// The event pages' "Stay nearby" box (Stay22 through /api/hotels/go), centred
// on the itinerary's base. Same cache and selection as the event pages.
export default async function WeekendStays({ stay }) {
  if (!stay) return null;
  let found = { places: [], unavailable: false };
  try { found = await cachedEventStays(stay.lat, stay.lng); } catch { found = { places: [], unavailable: true }; }
  if (found.unavailable || !found.places.length) return null;
  return <section id="stay-nearby" className="wk-stays" aria-label={`Stay nearby: ${stay.label}`}>
    <style dangerouslySetInnerHTML={styleHtml(WF_PLACE_CARD_CSS + `.wk-stays{margin:8px 0 4px;min-width:0}`)} />
    <EventStayCards places={found.places} surface="weekend_itinerary_stays" title="Stay nearby" description={`Top rated stays near ${stay.label}.`} label={`Hotels near ${stay.label}`} />
  </section>;
}
