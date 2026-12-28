// "Tours near here" on /places pages (benchmark finding 2026-12-24). The page
// loads the options (lib/placeNearbyCatalog.js placeNearbyToursFor, year round
// Viator tours from the shared event nearby source) and hands them in; this
// draws them with the event pages' own EventNearbyPicks cards under the tour
// heading and its own click surface, so tour taps are counted apart from the
// tickets shelf. No options means nothing is drawn. Kept synchronous so every
// place page render stays a plain render.
// Locked by scripts/test-place-nearby-tours.mjs.
import EventNearbyPicks from "./EventNearbyPicks.js";
import { placeToursIntro, PLACE_TOURS_HEADING, PLACE_TOURS_SURFACE } from "../../lib/placeNearbyTours.js";

export default function PlaceNearbyTours({ picks, name = "", city = "" }) {
  const rows = Array.isArray(picks) ? picks.filter(Boolean) : [];
  if (!rows.length) return null;
  return (
    <div data-place-nearby-tours={rows.length} style={{ marginTop: 22 }}>
      <EventNearbyPicks picks={rows} eventName={name} placement="place_page_tours"
        heading={PLACE_TOURS_HEADING} surface={PLACE_TOURS_SURFACE}
        intro={placeToursIntro({ name, city })} />
    </div>
  );
}
