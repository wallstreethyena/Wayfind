// lib/connectorData.js: SERVER-ONLY. The live readers behind the public
// connector (lib/connectorTools.js). Free and bounded by construction:
//   - events: ONE hourly-cached list of the whole set, plus a short in-memory
//     copy so a burst of questions does not unpack it each time;
//   - places: the same ranking the city pages print, inventoryOnly (never a
//     Places call), cached per category and city from a fixed list of cities;
//   - one place: Wayfind's own identity row and editorial, no Google details;
//   - booking products: the ONE verified product per place (wf_place_products),
//     the same read place cards do. A table read, never a partner API call;
//   - guides: the published guide list and holiday hubs, from code, no read;
//   - the planner's daily budget: one shared counter (lib/serverCache.js). The
//     planner itself is wired in app/api/mcp/route.js and is OFF by default.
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
import { fetchPlaceProducts } from "./plannerBookActions.js";
import { GUIDES } from "./guides.js";
import { guideImage, GUIDE_PATH } from "./connectorGuideCards.js";
import { currentGuides } from "./guideLifecycle.js";
import { isSeoRedirectedPath } from "./seoRedirects.js";
import { CHRISTMAS_TOPIC_PAGES, CHRISTMAS_TOPIC_SLUGS, christmasTopicPath } from "./christmasTopicPages.js";
import { FLORIDA_WEEKEND_PATH } from "./floridaWeekend.js";
import { WEEKEND_HUB_PATH } from "./weekendItineraries.js";
import { FREE_INDEX_PATH, FREE_INDEX_TITLE } from "./freeThingsIndex2027.js";
import { siteTodayStr } from "./siteTime.js";
import { cget, cset } from "./serverCache.js";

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

/** One booking product per place, for at most 20 ranked places. Fails soft to {}. */
async function readProducts(ids) {
  return fetchPlaceProducts((ids || []).slice(0, 20), { timeoutMs: 2000 });
}

// Christmas hubs are worth offering from mid October to early January; the New
// Year's hub until New Year's Day is over. Out of season they are not offered.
const christmasSeason = (md) => md >= "10-15" || md <= "01-06";
const newYearsSeason = (md) => md >= "12-01" || md <= "01-01";

/** Every guide and hub page a person can be pointed to, in the order Wayfind lists them. */
export function guideList(today = siteTodayStr()) {
  const md = String(today).slice(5);
  const hubs = [
    { path: FLORIDA_WEEKEND_PATH, title: "This Weekend in Florida", description: "Statewide weekend events and local picks, updated daily.", area: "Florida", keyword: "weekend events" },
    { path: "/florida-events", title: "Florida Events Calendar", description: "Dated Florida events checked against organizer listings.", area: "Florida", keyword: "events calendar festivals" },
    { path: WEEKEND_HUB_PATH, title: "Florida Weekend Itineraries", description: "Friday to Sunday trip plans built around major Florida events.", area: "Florida", keyword: "itinerary trip plan weekend" },
    { path: FREE_INDEX_PATH, title: FREE_INDEX_TITLE, description: "City by city counts of free Florida beaches, parks, museums, waterfronts and free community events.", area: "Florida", keyword: "free things to do" },
  ];
  if (christmasSeason(md)) {
    hubs.push({ path: "/christmas-in-florida", title: "Christmas in Florida", description: "Florida holiday events, parades, lights and shows, by region, with dates and tickets.", area: "Florida", keyword: "christmas holiday lights parades" });
    for (const slug of CHRISTMAS_TOPIC_SLUGS) {
      const t = CHRISTMAS_TOPIC_PAGES[slug];
      if (t && t.h1) hubs.push({ path: christmasTopicPath(slug), title: t.h1, description: t.description || "", area: t.kind === "region" ? t.h1 : "Florida", keyword: "christmas holiday" });
    }
  }
  if (newYearsSeason(md)) hubs.push({ path: "/new-years-in-florida", title: "New Year's Eve in Florida", description: "Florida New Year's Eve fireworks, events and countdowns.", area: "Florida", keyword: "new years eve nye fireworks countdown" });
  const published = currentGuides(GUIDES, today) || {};
  const guides = Object.keys(published)
    .filter((slug) => published[slug] && published[slug].title && !isSeoRedirectedPath(`/guides/${slug}`))
    .map((slug) => { const g = published[slug]; return { path: `/guides/${slug}`, title: g.title, description: g.description || "", area: g.region || "", keyword: g.keyword || "" }; });
  return [...hubs, ...guides].filter((g) => !isSeoRedirectedPath(g.path));
}

async function readGuides() {
  return guideList();
}

/**
 * Spend one call of the planner's daily budget. True when allowed. The counter
 * is shared across servers (lib/serverCache.js); a read failure refuses rather
 * than lets a paid call through uncounted.
 */
async function plannerAllowed(cap, today) {
  if (!(cap > 0)) return false;
  const key = `connector-planner|${today}`;
  let used;
  try {
    const hit = await cget(key);
    used = hit && hit.v && Number.isFinite(hit.v.n) ? hit.v.n : 0;
  } catch { return false; }
  if (used >= cap) return false;
  try { await cset(key, { n: used + 1 }, 2 * 24 * 3600 * 1000); } catch { return false; }
  return true;
}

// Optional rich guide output only. Read existing static editorial data on demand; no fetch or provider calls.
async function readGuideImages(paths) {
  const selected = [...new Set((Array.isArray(paths) ? paths : []).filter(p => typeof p === "string" && GUIDE_PATH.test(p)))].slice(0,20);
  if (!selected.length) return {};
  const [{ guideHero, GUIDE_IMAGE_BRIEFS }, { guideImageProblems }] = await Promise.all([
    import("./guideHero.js"), import("./guideImagePolicy.js"),
  ]);
  const images = Object.create(null);
  for (const path of selected) {
    const image = guideImage(path, { heroFor: guideHero, briefFor: slug => GUIDE_IMAGE_BRIEFS[slug], problems: guideImageProblems });
    if (image) images[path] = image;
  }
  return images;
}
export const connectorDeps = Object.freeze({ readEvents, readPlaces, readPlace, readProducts, readGuides, plannerAllowed, readGuideImages });
