// The Trending Now poster can highlight sourced model matches already present
// in its inventory. This selector has no network or effect on shelf ordering.
import { isBreakfastPlace } from "./breakfast.js";
import { isOpenNow, isOperational } from "./businessStatus.js";
import { servableNow } from "./daylight.js";
import { COVERED_CITIES } from "./landingCities.js";
import { safeUrl } from "./links.js";
import { areaSlugFromLabel, areaSlugFromPoint } from "./localTrendsArea.js";
import { NIGHT_OUT_MAX_MI } from "./nightOutIntent.js";
import { nowContext } from "./nowContext.js";
import { railDistanceMi } from "./railCoverage.js";
import { venueLean } from "./ranking.js";
import { byWayfindScore } from "./railRank.js";
import { trendingPlaceRail } from "./trendingRails.js";

const AI_PICK_WEATHER_MAX_AGE_MS = 30 * 60 * 1000;
const MAX_AI_PICKS = 3;

export function hasCurrentTrendingWeather(weather, nowMs) {
  const observedAt = weather?.observedAt;
  return Number.isFinite(nowMs) && Number.isFinite(observedAt) && observedAt <= nowMs
    && nowMs - observedAt <= AI_PICK_WEATHER_MAX_AGE_MS && Number.isFinite(weather.temp)
    && Number.isInteger(weather.code) && weather.code >= 0 && weather.code <= 99;
}

export function openAiTrendSource(item) {
  if (item?.signal !== "openai" || item.trending !== true || typeof item.place_id !== "string"
    || !item.place_id || !Array.isArray(item.sources)) return null;
  for (const url of item.sources) {
    if (typeof url !== "string" || !url.startsWith("https://")) continue;
    const href = safeUrl(url);
    if (href) return href;
  }
  return null;
}

/** Select up to three sourced model matches already present in this poster. */
export function selectTrendingAiPicks({ places, trends, center, city, weather, now = new Date() }) {
  const picks = new Set();
  if (!Array.isArray(places) || !places.length || trends?.reason !== "ok" || !Array.isArray(trends.places)) return picks;
  const { lat, lng } = center || {};
  if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return picks;
  const area = city ? areaSlugFromLabel(city) : areaSlugFromPoint(lat, lng);
  if (!area || trends.area !== area) return picks;
  const areaCenter = COVERED_CITIES[area];
  if (railDistanceMi(lat, lng, areaCenter.lat, areaCenter.lng) > NIGHT_OUT_MAX_MI) return picks;
  const nowMs = now instanceof Date ? now.getTime() : NaN;
  if (!hasCurrentTrendingWeather(weather, nowMs)) return picks;

  const matches = new Set(trends.places.filter(openAiTrendSource).map((item) => item.place_id));
  if (!matches.size) return picks;

  const context = nowContext({
    lat, lng, city, now, weather: { ...weather, feels: Number.isFinite(weather.feels) ? weather.feels : weather.temp },
  });
  const eligible = places.filter((place) => {
    if (!matches.has(place?.id) || !isOperational(place) || !Number.isFinite(place.lat) || !Number.isFinite(place.lng)
      || railDistanceMi(lat, lng, place.lat, place.lng) > NIGHT_OUT_MAX_MI) return false;
    const placeCity = place.locality || place.postalCity || place.city;
    if (placeCity && areaSlugFromLabel(placeCity) !== area) return false;
    if (!context.outdoorOK && venueLean(place).lean !== "indoor") return false;

    const open = isOpenNow(place, nowMs);
    if (open === false || !servableNow(place, { lat: place.lat, lng: place.lng, now: nowMs })) return false;
    const rail = trendingPlaceRail(place);
    if (context.timeBucket === "morning" && (rail === "parties" || rail === "shows"
      || (context.meal === "breakfast" && rail === "food" && !isBreakfastPlace(place)))) return false;
    // A late-night badge needs a credible late outing. Unknown venue hours
    // never become an opening claim, and typical daytime stops stay unbadged.
    if (context.timeBucket === "night" && open !== true) {
      return rail === "parties" || (context.meal === "dinner" && rail === "food" && !isBreakfastPlace(place));
    }
    return true;
  }).sort(byWayfindScore);
  for (const place of eligible) {
    picks.add(place.id);
    if (picks.size === MAX_AI_PICKS) break;
  }
  return picks;
}
