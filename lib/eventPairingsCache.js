// The curated page is ISR, while eventPairings reads current inventory
// through cache: "no-store". Keep that live read inside a Data Cache boundary:
// otherwise Next can pre-render the page and then reject the same read on an
// ISR miss as a static-to-dynamic change.
//
// v3 (2026-09-22): the outing engine (lib/eventOuting.js) picks different
// places for the SAME venue depending on what's happening there — a food
// festival at an amphitheater wants no restaurant slot, a concert at the
// same amphitheater wants dinner before the show. classifyEvent(event) runs
// OUTSIDE unstable_cache, before the cache boundary, and its result is
// passed in as an extra cache-key argument — so a concert and a food
// festival at one venue land in separate Data Cache entries instead of one
// venue-keyed entry silently serving the wrong archetype's picks to
// whichever event asked second. The key bump to v3 also drops any
// pre-outing-engine entry that still holds a bare governed-score sort.
//
// v4 (2026-09-30): twelve picks, closed places gated, price fit, cuisine
// variety, the quality floor and the daytime "Make a day of it" slot all
// change what a cached entry holds, so v3 entries must not be served.
// v5 (2026-09-30): golden hour, second act and family fun slots, plus the
// photoWorthy stamp and rankingNote suffix.
// v6 (2026-09-30): an empty core slot now triggers the suburban widen, so a
// thin block (Clearwater, Epcot) regains its meal picks; v5 entries held the
// starved shelf.
// v7 (2026-10-01): pass 3 adds to the nearby picks instead of rerunning the
// shelf, and thinness counts core picks only; v6 entries (written by preview
// builds) could hold a shelf whose nearby dinners were swapped for far ones.
// v8 (2026-10-04): selected outing picks display in descending badge order;
// retain their slots and selection without serving a pre-lawful ranked list.
import { unstable_cache } from "next/cache.js";
import { eventPairings } from "./eventPairings.js";
import { classifyEvent } from "./eventOuting.js";

// v9 (2026-10-13): drop cached filming claims; creator evidence is source-neutral.
// v10 (2026-11-13): refresh Christmas family outing classifications and card taxonomy fixes.
// v11: recognize curated Oktoberfest tastings and the plural family audience.
// v12: paired park events identify ticket requirements and outside options.
// v13 (2026-12-23): pass 5 fills the shelf; v12 entries hold the 3 pick shelf.
export const EVENT_PAIRINGS_CACHE_KEY = "event-pairings-v13";
export const EVENT_PAIRINGS_REVALIDATE_SECONDS = 3600;

export function createCachedEventPairings({ cache = unstable_cache, load = eventPairings } = {}) {
  const cachedByIdentity = cache(
    async (lat, lng, city, placeId, outingJson) => load({
      lat,
      lng,
      city,
      place_id: placeId,
      // Parsed back out of the cache key rather than re-classified, so the
      // cached entry and the classification that produced it can never drift.
      outing: outingJson ? JSON.parse(outingJson) : null,
    }, { requireComplete: true }),
    [EVENT_PAIRINGS_CACHE_KEY],
    { revalidate: EVENT_PAIRINGS_REVALIDATE_SECONDS },
  );

  return async (event) => {
    // The North Pole Express returns around 9 or 11 p.m. The shared rail
    // has no date-specific stop hours, travel time or time needed at the stop.
    if (event?.event_id === "frrm-north-pole-express-2026") return { places: [], unavailable: false };
    try {
      const ctx = classifyEvent(event || {});
      const places = await cachedByIdentity(
        event?.lat,
        event?.lng,
        event?.city || null,
        event?.place_id || event?.placeId || null,
        JSON.stringify(ctx),
      );
      return { places, unavailable: false };
    } catch (error) {
      // Keep the ISR page available, but catch outside unstable_cache so an
      // unavailable or incomplete result never enters the pairing Data Cache.
      // The parent page still owns its normal ISR lifetime.
      console.error("eventPairingsCache: pairing inventory unavailable", error);
      return { places: [], unavailable: true };
    }
  };
}

export const cachedEventPairings = createCachedEventPairings();
