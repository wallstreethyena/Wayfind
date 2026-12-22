// "Things to book near here" on /places pages (owner 2026-12-22). A server
// component: reads today's options (lib/placeNearbyTickets.js, from the hub's
// shared hourly event list) and draws them with the event pages' own
// EventNearbyPicks cards under the place page's heading and click surface.
// No options means nothing is drawn. Locked by scripts/test-place-nearby-tickets.mjs.
import EventNearbyPicks from "./EventNearbyPicks.js";
import { loadPlaceNearbyTickets, placeNearbyIntro, PLACE_NEARBY_HEADING, PLACE_NEARBY_SURFACE } from "../../lib/placeNearbyTickets.js";
import { readPlaceNearbyCatalog } from "../../lib/placeNearbyCatalog.js";
import { siteTodayStr } from "../../lib/siteTime";

export default async function PlaceNearbyTickets({ place, city = "" }) {
  const picks = await loadPlaceNearbyTickets(place, siteTodayStr(), { city, readRows: readPlaceNearbyCatalog });
  if (!picks.length) return null;
  return (
    <div data-place-nearby-tickets={picks.length} style={{ marginTop: 22 }}>
      <EventNearbyPicks picks={picks} eventName={place.name} placement="place_page"
        heading={PLACE_NEARBY_HEADING} surface={PLACE_NEARBY_SURFACE}
        intro={placeNearbyIntro({ name: place.name, city })} />
    </div>
  );
}
