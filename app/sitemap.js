import { EVENT_SERIES_HUBS } from "../lib/eventSeriesHubs.js";
// v4.16 — sitemap for the indexable SEO layer.
// lastmod is factual (guide `updated`) or omitted. Request-time `new Date()`
// made 678 URLs share one churning lastmod and taught crawlers nothing.
import { localGuideSitemapRows } from "../lib/localGuides.js";
import { GUIDES } from "../lib/guides";
import { currentGuides } from "../lib/guideLifecycle";
import { STANDALONE_GUIDE_INDEX } from "../lib/guideDedicatedRoutes";
import { BEACH_METROS } from "../lib/beaches";
import { EVENT_WINDOWS } from "../lib/eventsList";
import { TOWN_HUBS } from "../lib/cultureHubs";
import { CULTURE } from "../lib/cultureCorpus";
import { SITE_URL } from "../lib/site";
import { GREENVILLE_HREF } from "../lib/greenvilleEntry.js";
import { CROWN_PATH, CROWN_PUBLISHED } from "../lib/crownCampaign.js";
import { SEASONAL_SEARCH_HUBS } from "../lib/seasonalSearch";
import { CHRISTMAS_TOPIC_SLUGS, christmasTopicPath } from "../lib/christmasTopicPages.js";
import { compareSitemapRows } from "../lib/comparePages.js";
import { wrappedSitemapRows } from "../lib/floridaWrapped2026.js";
import { grandOpeningsSitemapRows } from "../lib/grandOpenings.js";
import { LANDING_CITIES, landingPaths } from "../lib/landing";
import { LANDING_CITIES as CITY_STATES } from "../lib/landingCities";
import { trendingCitySlugs } from "../lib/trending";
import { creatorSlugs } from "../lib/creatorPages";
import { sponsorSlugs, sponsorBySlug, isFloridaSponsor } from "../lib/sponsoredPlaces";
import { isSeoRedirectedPath } from "../lib/seoRedirects.js";
import { atlasContentUpdated } from "../lib/atlasPlaceAllowlist.js";
import { excludeInventoryClosedPlaces, listIndexedIds } from "../lib/placeIndex";
import { placePath } from "../lib/placePaths.js";
import { floridaEventSitemapRows } from "../lib/curatedEvents";
import { cachedCuratedEventList } from "../lib/curatedEventsCache";
import { unstable_cache } from "next/cache";
import { christmasResearchSitemapRows, withoutChristmasWatchlistTwins, CHRISTMAS_SEASON_END } from "../lib/christmasResearch";
import { siteTodayStr } from "../lib/siteTime";
import { NYE_CONTENT_UPDATED, NYE_ENDS_ON, nyeModel, nyeRegionPageIds, nyeRegionPath } from "../lib/newYearsEve.js";
import { nyeLiveTopics } from "../lib/newYearsEveTopics.js";
import { FESTIVALS_CONTENT_UPDATED, FESTIVALS_PATH, festivalsModel } from "../lib/festivals.js";
import { SPRING_BREAK_CONTENT_UPDATED, SPRING_BREAK_HUB_PATH, springBreakModel, springBreakRegionPageIds, springBreakRegionPath } from "../lib/springBreak.js";
import { BEST_OF_AREAS, BEST_OF_CONTENT_UPDATED, bestOfPath } from "../lib/bestOfAreas.js";
import { JANUARY_PATH, januaryContentUpdated, januaryModel } from "../lib/floridaMonthEvents.js";
import { VALENTINES_CONTENT_UPDATED, valentinesModel, valentinesRegionPageIds, valentinesRegionPath } from "../lib/valentines.js";
import { WEEKEND_CONTENT_UPDATED, WEEKEND_HUB_PATH, WEEKEND_ITINERARIES, weekendPath } from "../lib/weekendItineraries.js";

// Hourly, so the curated events layer below is read at request time. During
// `next build` fetchCuratedEvents() is deliberately a skipped read (returns []),
// so a build-time-only sitemap would list zero events forever.
import { tripLogEnv } from "../lib/tripLogServer";
import { listPublishedGuides } from "../lib/communityGuides";
import { readLeaderboard } from "../lib/leaderboard";
import { listTemplates } from "../lib/itineraryTemplates";
import { HOLIDAY_REPORT_PATH } from "../lib/holidayReport.js";
import { LIGHTS_INDEX_PATH } from "../lib/lightsIndex.js";
import { FREE_INDEX_DATA_VERIFIED, FREE_INDEX_PATH } from "../lib/freeThingsIndex2027.js";
import { PRESS_PATH, REPORTS_PATH } from "../lib/pressResource.js";
import { BADGE_HUB_PATH } from "../lib/topRatedBadge.js";
import { PICKED_BADGE_PATH } from "../lib/pickedByWayfind.js";
import { EMBED_HUB_PATH } from "../lib/trustEmbed.js";
import { grokBuzzEnabled, BUZZ_PATH } from "../lib/grokBuzz.js";
import { FLORIDA_WEEKEND_PATH } from "../lib/floridaWeekend.js";
import { EDITORIAL_INDEX_PATH, EDITORIAL_INDEX_UPDATED, guidePath, publishedGuides } from "../lib/editorialIndex.js";
import { AIRPORT_EDITORIAL_CHECKED_ON } from "../lib/airportEditorial.js";
import { REGIONAL_AIRPORT_GUIDES, regionalAirportPath } from "../lib/airportRegionalGuides.js";
import { AIRPORTS, AIRPORTS_CHECKED_ON, airportPath } from "../lib/airports.js";
import { CRUISE_PORTS, CRUISE_PORTS_CHECKED_ON, cruisePortPath } from "../lib/cruisePorts.js";

export const revalidate = 3600;
// Never prerendered at build: the build-phase events read is a deliberate
// skip (returns []), so a prerendered sitemap would be missing the whole
// events layer until its first hourly revalidation. Generation stays at
// request time, as this route always intended; the expensive reads inside
// are what got cached (below), not the document.
export const dynamic = "force-dynamic";

// The two database reads below used to run live on EVERY request: the place
// read's `cache: "no-store"` fetches opted this route out of ISR entirely
// (production answered every /sitemap.xml with x-vercel-cache: MISS and a
// 3.4-4.4s TTFB). Both reads now go through the hourly data cache — the exact
// freshness this route already declares — using the same packed reader as
// /florida-events for events (raw rows are ~2MB, over the cache-entry limit)
// and a plain cached read for the place-id list (a few dozen KB). Freshness
// is unchanged: data is at most one hour old, as `revalidate` always promised.
const getSitemapEvents = cachedCuratedEventList("sitemapEvents", ["sitemap-curated-events-v2"]);
const getSitemapPlaceIds = unstable_cache(async () => excludeInventoryClosedPlaces(await listIndexedIds(500)), ["sitemap-place-ids-v3"], { revalidate: 3600 });

export default async function sitemap() {
  // /coupons /map /best-of /p/ stay out: thin noindex hubs, personal
  // query variants, or infinite share-state. Durable events live at
  // /events/{city}/{window}. Durable places use their canonical /places/ path.
  const core = ["", "/guides", "/events", "/restaurants", "/things-to-do", GREENVILLE_HREF, "/nightlife", "/beaches", "/about", "/editorial-policy", "/how-wayfind-ranks", "/how-it-works", PRESS_PATH, BADGE_HUB_PATH, PICKED_BADGE_PATH, EMBED_HUB_PATH, "/connect", "/support", "/privacy", "/terms", "/plan-my-day"].map((p) => ({ url: SITE_URL + p }));
  // 2026-12-04: the permanent This Weekend in Florida page. Its picks are
  // recomputed daily (and rebuilt every Thursday), so its date is today's.
  const floridaWeekend = [{ url: SITE_URL + FLORIDA_WEEKEND_PATH, lastModified: new Date(`${siteTodayStr()}T12:00:00Z`) }];
  const guides = Object.keys(currentGuides(GUIDES)).map((slug) => {
    const updated = GUIDES[slug] && GUIDES[slug].updated;
    const row = { url: `${SITE_URL}/guides/${slug}` };
    if (updated) row.lastModified = new Date(updated);
    return row;
  });
  // Florida is the active market: out-of-market rows (the Hawaii towns and
  // Boston in the culture corpus) keep working at their URLs but leave the
  // sitemap, so search engines are not offered another market's pages.
  const FL_CITY_SLUGS = new Set(Object.entries(CITY_STATES).filter(([, c]) => c && c.state === "FL").map(([slug]) => slug));
  const culture = Object.keys(CULTURE).filter((m) => FL_CITY_SLUGS.has(m) || m === "keys").map((m) => ({ url: `${SITE_URL}/culture/${m}` }));
  // Every cat × LANDING_CITIES slug, plus ONLY the published evergreen pairs
  // (lib/evergreenCities.js) — a withheld pair has no page and no row here.
  // Evergreen slugs are not LANDING_CITIES keys, so "not a known non-FL city"
  // keeps them while dropping the HI towns.
  const landing = landingPaths().filter((p) => { const c = CITY_STATES[p.split("/")[2]]; return !c || c.state === "FL"; }).map((p) => ({ url: SITE_URL + p }));
  const hubs = Object.values(TOWN_HUBS).map((slug) => ({ url: `${SITE_URL}/florida/${slug}` }));
  const trending = [`${SITE_URL}/trending`, ...trendingCitySlugs().map((s) => `${SITE_URL}/trending/${s}`)].map((url) => ({ url }));
  // v8.33 — the indexable creator layer. Only creators who clear
  // creatorPages.MIN_SPOTS get a page, so this can never inflate the sitemap
  // with thin one-item URLs.
  const creators = [`${SITE_URL}/creators`, ...creatorSlugs().map((h) => `${SITE_URL}/creators/${encodeURIComponent(h)}`)].map((url) => ({ url }));
  const bestBeaches = Object.keys(BEACH_METROS).map((m) => ({ url: `${SITE_URL}/best-beaches/${m}` }));
  // LANDING_CITIES only: evergreen towns have no /events/<city>/<window> page
  // (that route fans out to live, partly metered event providers per geo).
  const eventWindows = Object.keys(LANDING_CITIES).filter((c) => FL_CITY_SLUGS.has(c)).flatMap((c) => Object.keys(EVENT_WINDOWS).map((w) => ({ url: `${SITE_URL}/events/${c}/${w}` })));
  // v8.43.1 — the paid-partner layer. sponsorSlugs() only returns advertisers
  // that cleared sponsorHasPage(); 2026-12-07 narrows the sitemap to Florida
  // sponsors so out-of-state venues stay live for direct links without diluting
  // Florida topical authority.
  const partners = [`${SITE_URL}/partners`, ...sponsorSlugs().filter((s) => isFloridaSponsor(sponsorBySlug(s))).map((s) => `${SITE_URL}/partners/${s}`)].map((url) => ({ url }));
  // 2026-09-28: the curated Florida events layer (/florida-events + one page
  // per event, each with Event JSON-LD) was indexable but absent from the
  // sitemap, which is CLAUDE.md lesson 5 ("new public content ships WITH its
  // sitemap"). Only upcoming, trusted Florida rows, the same gate the hub and
  // the single-event page apply. A failed read drops the events, never the
  // whole sitemap.
  // Start both reads together. On a cold inventory outage, keep the other
  // sitemap sections and withhold uncertain place details for this response.
  // Catch outside unstable_cache so a recovery can repopulate it immediately.
  const placeIdsPromise = getSitemapPlaceIds().catch(() => {
    console.warn("[sitemap] Place inventory unavailable; omitting place details for this response");
    return [];
  });
  let events = [];
  let eventRows = [];
  try { events = floridaEventSitemapRows(await getSitemapEvents().then((rows) => (eventRows = rows)), SITE_URL); } catch { events = []; eventRows = []; }
  // Christmas v4 (2026-10-13): the research-only Christmas listings have event
  // pages through the /florida-events/[slug] fallback; list the current ones.
  // A research slug that a different wf_events event already owns gets the
  // same "-christmas" page the cards link to (lib/christmasResearch.js).
  const eventSlugs = new Set(events.map((e) => decodeURIComponent(String(e.url).split("/florida-events/")[1] || "")));
  const christmasEvents = christmasResearchSitemapRows(SITE_URL, siteTodayStr(), eventSlugs).filter((row) => !events.some((e) => e.url === row.url));
  // A wf_events Christmas row whose 2026 edition is not confirmed (watchlist
  // twin) keeps its page for link health but is not offered to search engines
  // (live fix 2026-10-14). Collisions above still use every wf_events slug.
  const floridaEvents = [{ url: `${SITE_URL}/florida-events` }, ...withoutChristmasWatchlistTwins(events, eventRows, SITE_URL), ...christmasEvents];
  // Dedicated guide routes with their own page.js (robots index:true). The
  // fall-festivals guide has no GUIDES entry, so the loop above never listed
  // it; a slug that IS in GUIDES is already listed and is skipped here.
  const dedicatedGuides = STANDALONE_GUIDE_INDEX.filter(({ slug }) => !GUIDES[slug]).map(({ slug }) => ({ url: `${SITE_URL}/guides/${slug}` }));
  const placeIds = await placeIdsPromise;
  const places = [{ url: `${SITE_URL}/places` }, ...placeIds.map((id) => {
    const row = { url: SITE_URL + placePath(id) };
    const updated = atlasContentUpdated(id);
    if (updated) row.lastModified = updated;
    return row;
  })];
  // Off-topic movie pages (/movies/<id>) stay live for in-app navigation and
  // Fandango ticket clicks, but stay noindexed and out of the Florida sitemap.
  // 2026-12-05 (Search Console): Google last crawled the Christmas hub on
  // Nov 19. The hub lists every upcoming Florida Christmas listing, recomputed
  // from today's date, and the research data has at least one listing ending
  // on every day from Dec 5 to Jan 6 (84 on Dec 5, 74 on Dec 12, 1 on the
  // quietest days), so in season its list really changes every day. The topic
  // and region pages are narrower (a Nutcracker or train page can go days
  // unchanged), so they carry no date rather than a daily one Google would
  // learn to distrust. Out of season the hub carries none either.
  const christmasDay = siteTodayStr();
  const christmasLive = christmasDay <= CHRISTMAS_SEASON_END;
  const christmasLastModified = christmasLive ? { lastModified: new Date(`${christmasDay}T12:00:00Z`) } : {};
  const nyeLive = christmasDay <= NYE_ENDS_ON;
  const nyeLastModified = nyeLive ? { lastModified: new Date(`${NYE_CONTENT_UPDATED}T12:00:00Z`) } : {};
  const valentinesLastModified = { lastModified: new Date(`${VALENTINES_CONTENT_UPDATED}T12:00:00Z`) };
  const springBreakLastModified = { lastModified: new Date(`${SPRING_BREAK_CONTENT_UPDATED}T12:00:00Z`) };
  const seasonal = SEASONAL_SEARCH_HUBS.map(({ slug }) => ({
    url: `${SITE_URL}/${slug}`,
    ...(slug === "christmas-in-florida" ? christmasLastModified : slug === "new-years-in-florida" ? nyeLastModified : slug === "valentines-day-in-florida" ? valentinesLastModified : {}),
  }));
  // New Year's Eve area pages (lib/newYearsEve.js): only areas with enough real
  // listings for a page, the same rule the route applies. A failed events read
  // above leaves eventRows empty, which only drops the curated half.
  let nyeRegions = [];
  try {
    const nye = nyeModel(eventRows, christmasDay);
    // Topic pages (lib/newYearsEveTopics.js) with enough listings, while the season is live.
    const topics = nyeLive ? nyeLiveTopics(nye).map((t) => ({ url: SITE_URL + t.path, ...nyeLastModified })) : [];
    nyeRegions = [...nyeRegionPageIds(nye).map((id) => ({ url: SITE_URL + nyeRegionPath(id), ...nyeLastModified })), ...topics];
  } catch { nyeRegions = []; }
  // Festivals in Florida (lib/festivals.js): listed only while the page has enough listings to be indexed.
  let festivals = [];
  try { if (festivalsModel(eventRows, siteTodayStr()).indexable) festivals = [{ url: SITE_URL + FESTIVALS_PATH, lastModified: new Date(`${FESTIVALS_CONTENT_UPDATED}T12:00:00Z`) }]; } catch { festivals = []; }
  // Spring break 2027 (lib/springBreak.js): the hub, plus areas with enough listings.
  let springBreak = [];
  try { springBreak = [{ url: SITE_URL + SPRING_BREAK_HUB_PATH, ...springBreakLastModified }, ...springBreakRegionPageIds(springBreakModel(eventRows, siteTodayStr())).map((id) => ({ url: SITE_URL + springBreakRegionPath(id), ...springBreakLastModified }))]; } catch { springBreak = []; }
  // Valentine's Day 2027 area pages (lib/valentines.js); the hub is a seasonal row above.
  let valentines = [];
  try { valentines = valentinesRegionPageIds(valentinesModel(eventRows, siteTodayStr())).map((id) => ({ url: SITE_URL + valentinesRegionPath(id), ...valentinesLastModified })); } catch { valentines = []; }
  // Florida events in January (lib/floridaMonthEvents.js, SEO engine 2026-12-23): only
  // while the coming January has enough real listings, dated by its newest listing check.
  let january = [];
  try {
    const jan = januaryModel(eventRows, siteTodayStr());
    const updated = januaryContentUpdated(jan);
    if (jan.indexable) january = [{ url: SITE_URL + JANUARY_PATH, ...(updated ? { lastModified: new Date(updated) } : {}) }];
  } catch { january = []; }
  // Christmas overview pages (owner, 2026-11-25): parades, light shows, zoo lights, Nutcracker.
  const christmasTopics = CHRISTMAS_TOPIC_SLUGS.map((slug) => ({ url: SITE_URL + christmasTopicPath(slug) }));
  // Head-to-head comparison pages (owner 2026-12-04), hub first.
  const compare = compareSitemapRows(SITE_URL);
  // Grand Openings (owner 2026-12-10): the hub and every opening still showing today.
  const grandOpenings = grandOpeningsSitemapRows(SITE_URL, siteTodayStr());
  // 2026-12-16: Florida airport arrival pages (lib/airports.js), dated by their fact check.
  const airportEditorialDate = new Date(`${AIRPORT_EDITORIAL_CHECKED_ON}T12:00:00Z`);
  const airports = [{ url: SITE_URL + "/airports", lastModified: airportEditorialDate },
    ...AIRPORTS.map((a) => ({ url: SITE_URL + airportPath(a), lastModified: new Date(`${[AIRPORTS_CHECKED_ON, AIRPORT_EDITORIAL_CHECKED_ON].sort().at(-1)}T12:00:00Z`) })),
    ...REGIONAL_AIRPORT_GUIDES.map((a) => ({ url: SITE_URL + regionalAirportPath(a), lastModified: airportEditorialDate }))];
  // 2026-12-22: Florida cruise port guides (lib/cruisePorts.js), dated by their fact check.
  const cruisePorts = [{ url: SITE_URL + "/cruise-ports", lastModified: new Date(`${CRUISE_PORTS_CHECKED_ON}T12:00:00Z`) }, ...CRUISE_PORTS.map((p) => ({ url: SITE_URL + cruisePortPath(p), lastModified: new Date(`${CRUISE_PORTS_CHECKED_ON}T12:00:00Z`) }))];
  const crown = CROWN_PUBLISHED ? [{ url: `${SITE_URL}${CROWN_PATH}` }] : [];
  // Data reports (2026-11-27): the Florida Holiday Events Report, Article + Dataset JSON-LD.
  // 2026-12-04: the Florida Holiday Lights Index, Article + Dataset + ItemList JSON-LD.
  // The Lights Index recomputes its counts and "data as of" date every day
  // from the live listings (like This Weekend in Florida above), so its date
  // is today's; that also puts it in the daily IndexNow run for Bing.
  const reports = [
    { url: SITE_URL + REPORTS_PATH, lastModified: new Date(`${siteTodayStr()}T12:00:00Z`) },
    { url: SITE_URL + FREE_INDEX_PATH, lastModified: new Date(`${FREE_INDEX_DATA_VERIFIED}T12:00:00Z`) },
    { url: SITE_URL + HOLIDAY_REPORT_PATH },
    { url: SITE_URL + LIGHTS_INDEX_PATH, lastModified: new Date(`${siteTodayStr()}T12:00:00Z`) },
  ];
  // Florida Experiences Editorial Index (2026-12-10): the hub plus only the
  // guide pages with enough checked places to publish (lib/editorialIndex.js).
  const editorialUpdated = new Date(`${EDITORIAL_INDEX_UPDATED}T12:00:00Z`);
  const editorialIndex = [{ url: SITE_URL + EDITORIAL_INDEX_PATH, lastModified: editorialUpdated }, ...publishedGuides().map((g) => ({ url: SITE_URL + guidePath(g), lastModified: editorialUpdated }))];
  // Tour hubs (lib/eventSeriesHubs.js): one page compares every Florida date of a tour.
  const seriesHubs = EVENT_SERIES_HUBS.map((h) => ({ url: `${SITE_URL}${h.href}` }));
  const buzzing = grokBuzzEnabled() ? [{ url: SITE_URL + BUZZ_PATH }] : [];
  // AI engine (2026-11-27): Wayfind itineraries and community guides members
  // chose to publish, plus their hubs. Only include /community and /leaderboard
  // when they carry live rows so empty hubs never enter the sitemap as soft 404s.
  let community = [{ url: `${SITE_URL}/itineraries` }];
  try {
    const cfg = tripLogEnv();
    const [tpl, cg, lb] = await Promise.all([
      listTemplates(cfg).catch(() => []),
      listPublishedGuides(cfg, { limit: 48 }).catch(() => []),
      readLeaderboard(cfg, siteTodayStr()).catch(() => []),
    ]);
    // 2026-12-07: omit lastModified on /itineraries/* because generated_at is
    // stamped by the twice-daily refresh cron rather than a substantive edit.
    community = [
      ...community,
      ...tpl.map((t) => ({ url: `${SITE_URL}/itineraries/${t.slug}` })),
      ...(cg.length ? [{ url: `${SITE_URL}/community` }, ...cg.map((g) => ({ url: `${SITE_URL}/community/${g.slug}`, lastModified: g.updated_at ? new Date(g.updated_at) : undefined }))] : []),
      ...(Array.isArray(lb) && lb.length ? [{ url: `${SITE_URL}/leaderboard` }] : []),
    ];
  } catch {}
  // Best of <area> vacation pages (lib/bestOfAreas.js, owner 2026-12-26), dated by the editors' last check.
  const bestOfAreas = BEST_OF_AREAS.map((area) => ({ url: SITE_URL + bestOfPath(area.id), lastModified: new Date(`${BEST_OF_CONTENT_UPDATED}T12:00:00Z`) }));
  // Weekend itineraries (lib/weekendItineraries.js): permanent, year-free addresses.
  const weekendUpdated = new Date(`${WEEKEND_CONTENT_UPDATED}T12:00:00Z`);
  const weekends = [{ url: SITE_URL + WEEKEND_HUB_PATH, lastModified: weekendUpdated }, ...WEEKEND_ITINERARIES.map((it) => ({ url: SITE_URL + weekendPath(it.slug), lastModified: weekendUpdated }))];
  // Never offer 301-redirected consolidation sources in the sitemap.
  return [...core, ...seasonal, ...floridaWeekend, ...reports, ...editorialIndex, ...christmasTopics, ...compare, ...wrappedSitemapRows(SITE_URL), ...grandOpenings, ...airports, ...cruisePorts, ...nyeRegions, ...springBreak, ...festivals, ...bestOfAreas, ...valentines, ...january, ...weekends, ...guides, ...localGuideSitemapRows(), ...culture, ...landing, ...hubs, ...trending, ...creators, ...partners, ...bestBeaches, ...eventWindows, ...floridaEvents, ...seriesHubs, ...dedicatedGuides, ...crown, ...community, ...buzzing, ...places].filter((row) => row && row.url && !isSeoRedirectedPath(row.url));
}
