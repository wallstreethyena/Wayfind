// lib/connectorData.js: SERVER-ONLY. The live readers behind the public
// connector (lib/connectorTools.js). Free and bounded by construction:
//   - events: ONE hourly-cached list of the whole set, plus a short in-memory
//     copy so a burst of questions does not unpack it each time;
//   - places: the same ranking the city pages print, inventoryOnly (never a
//     Places call), cached per category and city from a fixed list of cities;
//   - one place: Wayfind's own identity row and editorial, no Google details.
import { unstable_cache } from "next/cache";
import { cachedCuratedEventList } from "./curatedEventsCache.js";
import { COVERED_CITIES } from "./landingCities.js";
import { rankedForCenter } from "./landing.js";
import { fetchLandingInventory } from "./landingInventory.js";
import { packForCache, unpackFromCache } from "./cachePack.js";
import { getInventoryIdentity } from "./inventoryIdentity.js";
import { getSkeleton, getVerifiedEditorial } from "./placeIndex.js";
import { atlasPlaceFor } from "./atlasPlaceAllowlist.js";
import { guidePlaceFor } from "./guidePlaceIndex.js";
import { confirmedClosure, isNotPublicPlace } from "./notPublicPlaces.js";
import { hasFloodClosure } from "./businessStatus.js";

const PLACE_MAX_MI = 17;
const POOL_LIMIT = 400;
// "Seafood in St. Petersburg" must not lead with Tampa, across the bay. When the
// city itself has enough, answer from it; a beach is worth the longer drive.
const IN_TOWN_MI = 8;
const ENOUGH = 5;
const MEMO_MS = 5 * 60 * 1000;
const readCuratedEvents = cachedCuratedEventList("connectorEvents", ["claude-connector-events-v1"]);

let memo = { at: 0, rows: null };
async function readEvents() {
  if (memo.rows && Date.now() - memo.at < MEMO_MS) return memo.rows;
  const rows = await readCuratedEvents();
  if (!Array.isArray(rows) || !rows.length) throw new Error("event list is empty"); // never an honest answer for Florida
  memo = { at: Date.now(), rows };
  return rows;
}

// The whole owned pool for one category and city. Cached on those two only, never
// on a visitor's words, so nobody can mint cache entries.
const readPool = unstable_cache(async (category, citySlug) => {
  const rows = await fetchLandingInventory(category, COVERED_CITIES[citySlug], { limit: POOL_LIMIT, failLoud: true, skipEditorial: true });
  return packForCache("connectorPlaces", rows.map((p) => { const { photo_url, photoRef, photos, owned_photos, photo_gallery, editorial, oh, ...row } = p; return row; }));
}, ["claude-connector-places-v1"], { revalidate: 21600 });

/** The city pages' own ranking (lib/landing.js) over that pool, after an optional filter. */
async function readPlaces(category, citySlug, keep) {
  const city = COVERED_CITIES[citySlug];
  if (!city) return [];
  const pool = unpackFromCache(await readPool(category, citySlug)) || [];
  const rows = keep ? pool.filter(keep) : pool;
  if (!rows.length) return [];
  const within = async (maxMi) => (await rankedForCenter(category, city, { inventoryRows: rows, inventoryOnly: true, failLoud: true, maxMi }, citySlug)) || [];
  if (category !== "beaches") {
    const inTown = await within(IN_TOWN_MI);
    if (inTown.length >= ENOUGH) return inTown;
  }
  return within(PLACE_MAX_MI);
}

async function readPlace(id) {
  if (isNotPublicPlace(id)) return null;
  const closure = confirmedClosure(id);
  if (closure) return { name: closure.name, status: "CLOSED_PERMANENTLY" };
  const atlas = atlasPlaceFor(id), guide = guidePlaceFor(id);
  const [row, skeleton, editorial] = await Promise.all([getInventoryIdentity(id), getSkeleton(id), getVerifiedEditorial(id)]);
  if (row && row.status === "EXCLUDED") return null; // a curation mark, not a place to send anyone
  const name = (row && row.name) || (skeleton && skeleton.name) || (atlas && atlas.name) || (guide && guide.name) || null;
  if (!name) return null;
  return {
    name,
    city: (row && (row.postal_city || row.locality)) || (atlas && atlas.city) || (guide && guide.city) || null,
    status: hasFloodClosure({ id }) ? "CLOSED_TEMPORARILY" : (row && row.status) || null,
    why: (editorial && editorial.why_here) || (guide && guide.description) || (atlas && atlas.description) || null,
    knownFor: (atlas && atlas.knownFor) || null,
    localTip: (editorial && editorial.local_tip) || null,
    bestTime: (editorial && editorial.best_time) || null,
  };
}

export const connectorDeps = Object.freeze({ readEvents, readPlaces, readPlace });
