// Hotels and Vrbo homes on a FINISHED event's page (2026-12-25).
//
// Why: the stay box under an event's ticket button is Wayfind's best partner
// earner (Vrbo homes from florida_event_stay_top and florida_event_stay drew
// 102 of the proven-human partner taps Dec 11-25), and most free Google
// visitors after a holiday land on pages whose event has already ended
// (Kris Kringle Village was the top Google page the week after it closed).
// Those ended pages had no stay box at all, so the reader who is still in the
// area, or planning the next trip there, had nothing to book.
//
// Same builder as the live page (lib/stayNearby.stayOptions): our own
// /api/hotels/go and /api/commerce/go routes, no guessed Vrbo market, no box
// when there is no place to name. No dates: the event's nights are past, so
// the partner opens on its own date picker instead of a closed night.
import { stayOptions, homesSurfaceFor } from "./stayNearby.js";
import { endedEventPoint } from "./eventNearbyPicks.js";

export const ENDED_STAY_SURFACE = "florida_event_ended_stay";

function ownPoint(e) {
  const lat = Number(e && e.lat), lng = Number(e && e.lng);
  return !!(e && e.lat != null && e.lng != null && Number.isFinite(lat) && Number.isFinite(lng) && !(lat === 0 && lng === 0));
}

/** { hotels, homes } for an ended, called off or postponed event, or null. */
export function endedEventStay(e) {
  if (!e || typeof e !== "object") return null;
  const at = endedEventPoint(e);
  const where = [e.venue && e.venue !== e.city ? e.venue : null, e.city, e.state || "FL"].filter(Boolean).join(", ");
  if (!at && !e.city) return null;
  return stayOptions({
    surface: ENDED_STAY_SURFACE,
    homesSurface: homesSurfaceFor(ENDED_STAY_SURFACE),
    content: e.event_id || e.slug || "",
    lat: at ? at.lat : null,
    lng: at ? at.lng : null,
    address: where,
    // A town centre is not the venue: search the written place, and let Vrbo
    // match on the town name rather than a borrowed pin.
    approximate: !ownPoint(e),
    city: e.city,
  });
}
