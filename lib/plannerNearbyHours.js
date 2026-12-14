// Text search ranks before it checks hours. For a specific day, also read the
// nearby places that have an hours snapshot, independently of text relevance.
// Keep the full snapshot (including exceptions). Only the slot checker may
// decide whether it supports a particular time or activity.
import { boxForRadius } from "./inventoryServe.js";
import { cachedInventoryRead } from "./inventoryAreaCache.js";
import { admitOwnedRows, readOwnedCategory } from "./ownedPool.js";
import { isUsableOwnedHours } from "./ownedHours.js";
import { withoutAdultVenues } from "./placeCategory.js";
import { sbEnv } from "./serverCache.js";

const RADIUS_METERS = 16000;
const FIELDS = "place_id,name,lat,lng,locality,category,primary_type,google_types,cuisines,status,excluded,signals";

export async function nearbyPlannerHours(origin, { env = sbEnv(), read = cachedInventoryRead, nowMs = Date.now(), includeNightlife = false } = {}) {
  if (!env || !Number.isFinite(origin?.lat) || !Number.isFinite(origin?.lng)) return [];
  try {
    // Opt in only for an evening outing without children. Use the same
    // radius, freshness, visibility and special-hours rules as dining.
    const categories = includeNightlife ? "food,attractions,nightlife" : "food,attractions";
    const box = boxForRadius(origin.lat, origin.lng, RADIUS_METERS);
    const { rows } = await readOwnedCategory(env, null, box, {
      fields: FIELDS,
      deadlineAt: Date.now() + 1500,
      fetchImpl: (url, init, ms) => read(env, url + `&category=in.(${categories})&signals->owned_hours=not.is.null`, init, ms),
    });
    const { places, admitted } = admitOwnedRows(rows, origin, { maxMi: RADIUS_METERS / 1609.344 });
    return withoutAdultVenues(places.flatMap((place, index) => {
      const row = admitted[index].row;
      const hours = row.signals?.owned_hours;
      if (!Number.isFinite(Date.parse(hours?.verifiedAt)) || !isUsableOwnedHours(hours, nowMs)) return [];
      return [{ ...place, city: row.locality, priceNum: place.priceLevel, ownedHours: hours }];
    }));
  } catch {
    // An unavailable supplemental read must not erase search or events.
    return [];
  }
}
