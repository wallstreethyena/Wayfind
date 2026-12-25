// lib/eventStaysCached.js — THE ONE DATA-CACHE ENTRY FOR AN EVENT'S STAYS.
//
// app/components/EventStays.js (the server-rendered rail) and
// app/api/events/venue-nearby/route.js (the browser re-anchor after Apple moves
// a provider venue) both read stays for a point. They share this wrapper so one
// point costs one cache entry, whoever asks first: the same key, the same
// lifetime, the same eventStays({ lat, lng }) call. The inventory reads stay
// inside a Data Cache boundary so they cannot switch the parent ISR event page
// to dynamic rendering at runtime.
import { unstable_cache } from "next/cache.js";
import { eventStays, bookableHotelsNear } from "./eventStays.js";

export const EVENT_STAYS_CACHE_KEY = "event-stays-v6";
export const EVENT_STAYS_REVALIDATE_SECONDS = 3600;

export function createCachedEventStays({ cache = unstable_cache, load = eventStays } = {}) {
  return cache(
    async (lat, lng) => load({ lat, lng }),
    [EVENT_STAYS_CACHE_KEY],
    { revalidate: EVENT_STAYS_REVALIDATE_SECONDS },
  );
}

export const cachedEventStays = createCachedEventStays();

// app/hotels-nearby reads the full bookable list for a point. Points are
// rounded to about 100 meters so nearby links share one entry.
const cachedBookable = unstable_cache(
  async (lat, lng) => {
    const result = await bookableHotelsNear({ lat, lng });
    // A failed read must not be remembered as "no hotels here" for an hour.
    if (result.unavailable) throw new Error("hotel inventory unavailable");
    return result.places;
  },
  ["hotels-nearby-v1"],
  { revalidate: EVENT_STAYS_REVALIDATE_SECONDS },
);
export async function cachedBookableHotels(lat, lng) {
  try {
    return { places: await cachedBookable(Number(lat.toFixed(3)), Number(lng.toFixed(3))), unavailable: false };
  } catch {
    return { places: [], unavailable: true };
  }
}
