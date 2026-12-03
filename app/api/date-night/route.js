export const runtime = "nodejs";

// /api/date-night — owned-inventory journey for the Date Night qualified intent.
//
// NO Google Places, Place Details, or photo APIs. Inventory is wf_inventory.
// Weather is the existing keyless Open-Meteo fetch (same shape as /api/weather).
// Beach conditions are getBeachConditions (already fail-closed). Ranking is
// never for sale.
//
// WEATHER (founder lock, 2026-08-29): Beach only when we KNOW the evening is
// good. nowContext.outdoorOK fails OPEN on unknown weather — that is correct
// for the rest of the app and WRONG here. dateNightBeachOk requires
// weather.known AND outdoorOK AND beach.show. Any unknown → Museums, hide Beach.

import { invRowToPlace, serveFromInventory } from "../../../lib/inventoryServe.js";
import { fetchOwnedPool } from "../../../lib/ownedPool.js";
import { makeReadCache } from "../../../lib/inventoryReadCache.js";
import { NET_DEADLINE_MS, deadlineSignal } from "../../../lib/fetchDeadline.js";
import { getBeachConditions } from "../../../lib/marine.js";
import { nowContext } from "../../../lib/nowContext.js";
import { BROWSE_INVENTORY_N } from "../../../lib/browseInventory.js";
import {
  DATE_NIGHT_RAIL_DEFS,
  DATE_NIGHT_WIDEN_MI,
  composeDateNightRails,
  isDateDinner,
  isDateShopping,
  toDateNightPlace,
} from "../../../lib/dateNightIntent.js";
import { completeAnswersOnly, fastCachedRail, geoCell } from "../../../lib/railFastCache.js";
import { windowRailAnswer } from "../../../lib/railResponse.js";
import { pageOneRail } from "../../../lib/railPage.js";
import { loadOwnerPickIds, applyCuratorPicksServer } from "../../../lib/curatorPicksServer.js";

const WX_WAIT_MS = 650;

const WX_URL =
  "https://api.open-meteo.com/v1/forecast?current=temperature_2m,apparent_temperature,relative_humidity_2m,weather_code,wind_speed_10m,dew_point_2m" +
  "&daily=temperature_2m_max,temperature_2m_min,precipitation_probability_max,sunset,sunrise,uv_index_max" +
  "&hourly=temperature_2m,apparent_temperature,weather_code,is_day" +
  "&temperature_unit=fahrenheit&wind_speed_unit=mph&timezone=auto&forecast_days=2";

function json(obj, status = 200, cache = "public, s-maxage=3600, stale-while-revalidate=86400") {
  return Response.json(obj, {
    status,
    headers: { "cache-control": cache },
  });
}

export async function raceWithWeatherBudget(wxReady, budgetMs = WX_WAIT_MS) {
  let wxTimer;
  try {
    await Promise.race([wxReady, new Promise((r) => { wxTimer = setTimeout(r, Math.max(0, Number(budgetMs) || 0)); })]);
  } catch {
    // Unknown weather fails closed to Museums.
  } finally {
    clearTimeout(wxTimer);
  }
}

async function fetchWeather(lat, lng) {
  try {
    const url = WX_URL + "&latitude=" + encodeURIComponent(lat) + "&longitude=" + encodeURIComponent(lng);
    const r = await fetch(url, { next: { revalidate: 600 }, signal: deadlineSignal(1500) });
    if (!r.ok) return null;
    const j = await r.json();
    return j && typeof j === "object" ? j : null;
  } catch {
    return null;
  }
}

async function buildDateNightAnswer({ lat, lng, city, hour }) {
  const radiusM = DATE_NIGHT_WIDEN_MI * 1609.34;
  const n = BROWSE_INVENTORY_N;
  const origin = { lat, lng };

  let wxSignals = { weatherKnown: false, outdoorOK: false, beachShow: false, gateWhy: null };
  const wxReady = Promise.all([
    fetchWeather(lat, lng),
    getBeachConditions(lat, lng).catch(() => ({ show: false })),
  ]).then(([weather, beachCond]) => {
    const ctx = nowContext({ lat, lng, city, weather, hour });
    wxSignals = {
      weatherKnown: !!(ctx.weather && ctx.weather.known),
      outdoorOK: ctx.outdoorOK === true,
      beachShow: !!(beachCond && beachCond.show === true),
      gateWhy: ctx.gateWhy || null,
    };
  }).catch(() => {});

  /**
   * CANDIDATE INTEGRITY — IDENTITY BEFORE RANKING, RANKING BEFORE OUTPUT CAP.
   *
   * Dinner and Shopping are narrow questions over broad owned categories, so
   * they both use fetchOwnedPool with the REAL predicate from dateNightIntent.
   * That reader pages the owned box deterministically to exhaustion, applies
   * serviceability + exact radius + identity, and only then lets the composer
   * rank/output the survivors. The other reads below already carry chip
   * identities into serveFromInventory, which applies those before its top-N.
   *
   * Shopping used to be worse than starved: the composer declared the rail but
   * this route never read shopping inventory at all, making it permanently
   * empty. Feeding its exact identity here closes that gap without widening the
   * predicate or changing the score.
   */
  // 2026-09-23 — ONE per-compute read cache for the 8 serveFromInventory
  // calls below. nightlife (speakeasy/music/clubs) and attractions
  // (spa/tours/museums/beaches) each ask the SAME origin+radius three-plus
  // times under different chips; without this each call repeats the whole
  // exhaustive paged box read for its physical category from scratch.
  // lib/inventoryServe.js's readCache branch keys the box READ itself
  // without `sub`, so these calls collapse into one paged network read per
  // physical category instead of one per chip. Scoped to THIS request only —
  // never shared across requests (see lib/inventoryReadCache.js's header).
  const readCache = makeReadCache();
  const toIntentPlace = (row, o) => toDateNightPlace(invRowToPlace(row), o);
  const ownedPools = Promise.all([
    fetchOwnedPool(lat, lng, {
      categories: ["food"],
      radiusMi: DATE_NIGHT_WIDEN_MI,
      deadlineMs: NET_DEADLINE_MS,
      toPlace: toIntentPlace,
      identity: isDateDinner,
    }),
    fetchOwnedPool(lat, lng, {
      categories: ["shopping"],
      radiusMi: DATE_NIGHT_WIDEN_MI,
      deadlineMs: NET_DEADLINE_MS,
      toPlace: toIntentPlace,
      identity: isDateShopping,
    }),
  ]);

  const pools = await Promise.all([
    ownedPools.then(([dinner]) => dinner.places),
    serveFromInventory("food", lat, lng, radiusM, n, "dessert", { readCache }),
    serveFromInventory("nightlife", lat, lng, radiusM, n, "speakeasy", { readCache }),
    serveFromInventory("nightlife", lat, lng, radiusM, n, "music", { readCache }),
    serveFromInventory("nightlife", lat, lng, radiusM, n, "clubs", { readCache }),
    serveFromInventory("attractions", lat, lng, radiusM, n, "spa", { readCache }),
    serveFromInventory("attractions", lat, lng, radiusM, n, "tours", { readCache }),
    serveFromInventory("attractions", lat, lng, radiusM, n, "museums", { readCache }),
    serveFromInventory("attractions", lat, lng, radiusM, n, "beaches", { readCache }),
    ownedPools.then(([, shopping]) => shopping.places),
  ]);

  // Weather is optional enrichment. Give in-flight weather/marine reads a
  // bounded 650ms window after DB pools settle; unknown conditions still fail
  // closed to Museums and never hold the place answer hostage.
  await raceWithWeatherBudget(wxReady, WX_WAIT_MS);
  const seen = new Set();
  const places = [];
  for (const raw of pools.flat()) {
    const row = toDateNightPlace(raw, origin);
    if (!row || seen.has(row.id)) continue;
    seen.add(row.id);
    places.push(row);
  }
  // Owner picks land before the composer ranks/caps (lib/curatorPicksServer.js); unknown -> untouched.
  let ranked = places;
  try { ranked = applyCuratorPicksServer(places, await loadOwnerPickIds()); } catch { ranked = places; }
  const composed = composeDateNightRails(ranked, {
    weatherKnown: wxSignals.weatherKnown,
    outdoorOK: wxSignals.outdoorOK,
    beachShow: wxSignals.beachShow,
  });
  const [dinnerPool, shoppingPool] = await ownedPools;
  const degraded = !!dinnerPool.stats.degraded || !!shoppingPool.stats.degraded;
  return {
    rails: composed.rails,
    degraded,
    sourceStats: {
      dinner: dinnerPool.stats,
      shopping: shoppingPool.stats,
    },
    beachOk: composed.beachOk,
    hidden: composed.hidden,
    weather: {
      known: wxSignals.weatherKnown,
      outdoorOK: wxSignals.outdoorOK,
      beachShow: wxSignals.beachShow,
      gateWhy: wxSignals.gateWhy,
    },
  };
}

export async function GET(req) {
  const { searchParams } = new URL(req.url);
  const lat = parseFloat(searchParams.get("lat"));
  const lng = parseFloat(searchParams.get("lng"));
  if (!Number.isFinite(lat) || !Number.isFinite(lng)) {
    return json({ error: "lat and lng are required" }, 400, "no-store");
  }
  const hourRaw = parseFloat(searchParams.get("hour"));
  const hour = Number.isFinite(hourRaw) ? hourRaw : undefined;
  const city = String(searchParams.get("city") || "").slice(0, 40) || null;
  const full = searchParams.get("full") === "1";
  const railId = searchParams.get("rail") || "";
  const page = searchParams.get("page");
  const size = searchParams.get("size");
  const hourBucket = Number.isFinite(hour) ? Math.floor(hour / 3) : "auto";
  // Rebuild persisted answers under the new Date Night tour eligibility rule.
  const key = `date-night:v3:${geoCell(lat)}:${geoCell(lng)}:${hourBucket}`;
  let cached;
  try {
    cached = await fastCachedRail(key, () => buildDateNightAnswer({ lat, lng, city, hour }), {
      name: "date-night-rails",
      usable: completeAnswersOnly((value) => Array.isArray(value.rails) && value.rails.length),
    });
  } catch (error) {
    console.error("[api/date-night] inventory unavailable", { message: String(error?.message || error) });
    return json({ error: "Date Night inventory is temporarily unavailable" }, 503, "no-store");
  }
  const answer = cached.value;
  const incomplete = !answer.rails || answer.rails.length === 0 || answer.degraded === true;
  const headers = {
    "cache-control": incomplete ? "no-store" : "public, s-maxage=3600, stale-while-revalidate=86400",
    "x-wayfind-fast-cache": cached.state,
  };
  if (railId) {
    const knownDef = DATE_NIGHT_RAIL_DEFS.find((r) => r.id === railId);
    const railsForPaging = knownDef && !answer.rails.some((r) => r.id === railId)
      ? [...answer.rails, { ...knownDef, places: [], total: 0 }]
      : answer.rails;
    const paged = pageOneRail(railsForPaging, railId, { page, size });
    if (!paged) return Response.json({ error: "unknown rail" }, { status: 404, headers: { "cache-control": "no-store" } });
    return Response.json({ rail: railId, ...paged }, { status: 200, headers });
  }
  return Response.json(windowRailAnswer(answer, full), { status: 200, headers });
}