// Owned search: place names stay on the free inventory matcher. Pages, guides,
// events, and coupons come from the library index. The optional Gemini filter
// is inside searchLibrary and stays off unless WAYFIND_SEARCH_UNDERSTAND=on.
import { greenvilleSearchResponse } from "../../../lib/greenvilleSearch.js";
import { searchOwnedPlaces } from "../../../lib/directSearch.js";
import { resolveSearchIntent } from "../../../lib/searchIntent.js";
import { searchLibrary } from "../../../lib/unifiedSearch.js";
import { searchExperienceCatalogCards, searchResultCards, isFreeOwnedPlace } from "../../../lib/searchCards.js";
import { experienceSearchParams } from "../../../lib/searchShareUrl.js";
import { pluralFallbackQuery } from "../../../lib/searchRank.js";
import { evaluateMomentSemanticEligibility } from "../../../lib/searchSemantics.js";
import { countryFromHeaders } from "../../../lib/adConsentRegion.js";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const NO_STORE = { "Cache-Control": "private, no-store, max-age=0" };

export async function GET(request, context) {
  const params = new URL(request.url).searchParams;
  if (params.has("facet") || params.has("similar")) {
    const query = String(params.get("q") || "").trim().slice(0, 160);
    const { facets, similar } = experienceSearchParams(params);
    const failed = (reason) => ({
      status: "unavailable", source: "owned-experience-catalog", query, reason, places: [], cards: [],
    });
    let discovery;
    try {
      discovery = facets.length || similar
        ? await searchExperienceCatalogCards({
            query, facets, similar,
            near: String(params.get("near") || "").trim().slice(0, 160),
            lat: params.get("lat"),
            lng: params.get("lng"),
            includePlannerHours: context?.includePlannerHours === true,
          })
        : failed("invalid_experience_query");
    } catch (error) {
      console.error("[experience-catalog] unavailable:", error.message);
      discovery = failed("source_unavailable");
    }
    return Response.json(discovery, { status: 200, headers: NO_STORE });
  }
  const destination = greenvilleSearchResponse({
    query: params.get("q"), lat: params.get("lat"), lng: params.get("lng"),
  });
  if (destination) return Response.json(destination, { status: 200, headers: NO_STORE });
  const includeTrace = params.get("trace") === "1";
  let result;
  try {
    result = await searchOwnedPlaces({
      query: params.get("q"),
      lat: params.get("lat"),
      lng: params.get("lng"),
    });
  } catch {
    result = {
      status: "unavailable",
      places: [],
      source: "owned-inventory",
      query: String(params.get("q") || "").trim().slice(0, 160),
      reason: "source_unavailable",
    };
  }
  // A one-word plural with no place match retries its singular once ("Bars"
  // finds the same bars as "bar"). Only a real place answer replaces the
  // first one, and everything below then reads the query that matched.
  let query = params.get("q");
  const singular = pluralFallbackQuery(query);
  if (singular && result && result.reason !== "unsupported_location" && !(Array.isArray(result.places) && result.places.length)) {
    try {
      const retry = await searchOwnedPlaces({ query: singular, lat: params.get("lat"), lng: params.get("lng") });
      if (retry && Array.isArray(retry.places) && retry.places.length) {
        result = { ...retry, query: result.query, matchedAs: singular };
        query = singular;
      }
    } catch {
      // The first answer stands.
    }
  }
  const parsedIntent = resolveSearchIntent(params.get("q"), { lat: params.get("lat"), lng: params.get("lng") });
  // A "free" search returns only places the free rule admits. The place
  // matcher reads the raw query, and the client lists `places` as choices
  // when there are no cards, so a paid name match must not ride along.
  if (result && Array.isArray(result.places) && result.places.length) {
    let places = result.places;
    if (parsedIntent.free) {
      places = places.filter(isFreeOwnedPlace);
    }
    if (parsedIntent.recognized) {
      places = places.filter((p) => {
        const name = typeof p.displayName === "string" ? p.displayName : p.displayName && p.displayName.text;
        return evaluateMomentSemanticEligibility(
          {
            kind: "place",
            id: p.id,
            title: name || p.name,
            primaryType: p.primaryType,
            types: p.types,
            tags: p.tags,
            ownedHours: p.ownedHours,
          },
          { intentId: parsedIntent.id, constraints: parsedIntent.constraints },
        ).eligible;
      });
    }
    if (places.length !== result.places.length) {
      result = { ...result, places };
    }
  }
  // An out-of-coverage point, or a named city we do not cover, stays a place
  // miss. Gastonia must keep that exact JSON. A known phrase with no point
  // still has a page: "things to do" before GPS resolves is Parrish, the
  // home market. An unknown query with no point does not run, so it cannot
  // surface another city's coupons.
  const lat = params.get("lat");
  const lng = params.get("lng");
  const finiteParam = (value) => value != null && String(value).trim() !== "" && Number.isFinite(Number(value));
  const hasPoint = finiteParam(lat) && finiteParam(lng);
  const phraseWithoutPoint = !hasPoint && parsedIntent.recognized === true;
  if (result && (result.reason !== "unsupported_location" || phraseWithoutPoint)) {
    let filters = null;
    try {
      const library = await searchLibrary({
        query: params.get("q"),
        lat,
        lng,
        requestCountry: process.env.VERCEL === "1" ? countryFromHeaders(request.headers) : null,
      });
      filters = library.meta && library.meta.filters;
      if (library.results && library.results.length) {
        const next = { ...result, status: "ok", results: library.results };
        delete next.reason;
        result = next;
      }
    } catch {
      // The place answer still stands when the library read throws.
    }
    try {
      const cards = await searchResultCards({
        query,
        lat,
        lng,
        ownedPlaces: result.places,
        filters,
        env: process.env,
        includeTrace,
        includePlannerHours: context?.includePlannerHours === true,
      });
      if (cards.cards && cards.cards.length) {
        const next = { ...result, status: "ok", cards: cards.cards };
        delete next.reason;
        result = next;
      }
      if (includeTrace && cards._trace) {
        result = { ...result, _trace: cards._trace };
      }
    } catch {
      // A card-feed failure leaves the place and library answer in place.
    }
  }
  return Response.json(result, { status: 200, headers: NO_STORE });
}
