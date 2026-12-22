// "Things to book near here" on /places pages (owner 2026-12-22). The page
// loads today's options (lib/placeNearbyCatalog.js placeNearbyTicketsFor, from
// the hub's shared hourly event list) and hands them in; this draws them with
// the event pages' own EventNearbyPicks cards under the place page's heading
// and click surface. No options means nothing is drawn. Kept synchronous so
// every place page render (and its guards) stays a plain render.
// Locked by scripts/test-place-nearby-tickets.mjs.
import EventNearbyPicks from "./EventNearbyPicks.js";
import { placeNearbyIntro, PLACE_NEARBY_HEADING, PLACE_NEARBY_SURFACE } from "../../lib/placeNearbyTickets.js";

export default function PlaceNearbyTickets({ picks, name = "", city = "" }) {
  const rows = Array.isArray(picks) ? picks.filter(Boolean) : [];
  if (!rows.length) return null;
  return (
    <div data-place-nearby-tickets={rows.length} style={{ marginTop: 22 }}>
      <EventNearbyPicks picks={rows} eventName={name} placement="place_page"
        heading={PLACE_NEARBY_HEADING} surface={PLACE_NEARBY_SURFACE}
        intro={placeNearbyIntro({ name, city })} />
    </div>
  );
}
