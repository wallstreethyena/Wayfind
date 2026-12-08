// lib/placeUsefulness.js — pure evaluator and sourcing-provenance contract for
// Wayfind's 6-point Local Page Usefulness Standard (Req 4, 2026-12-07).
//
// Every prioritized Florida place page and local hub is evaluated against six
// practical visitor questions without ever inventing visits or unverified facts:
//   1. whyAndWho      — why choose it & who enjoys it
//   2. budget         — realistic budget (verified admission / free entry / price tier)
//   3. whenToGo       — when to go (hours, seasonal window, best time, typical visit)
//   4. parking        — parking info (PlaceParkingMap verified coords or explicit tip)
//   5. weatherNote    — rainy-day / weather guidance (verified indoor/outdoor or note)
//   6. nearbyPairing  — nearby pairing activity (placeFeaturedIn nearby / city / guide)
//
// Provenance honesty rule:
//   - Only places with verified exact-place_id coverage from Wayfind's own
//     @cindy.selects series carry the team-visit label (with clear disclosure).
//   - All other places carry an explicit clearly-sourced label and must NEVER
//     fabricate first-person visit claims ("we visited", "when we went", etc.).
import { creatorVideosFor } from "./creatorSignals.js";

export const LOCAL_USEFULNESS_CRITERIA = Object.freeze([
  "whyAndWho",
  "budget",
  "whenToGo",
  "parking",
  "weatherNote",
  "nearbyPairing",
]);

const TEAM_HANDLES = new Set(["cindy.selects"]);

const WEATHER_HINT_RX = /\b(?:rain|rainy|indoor|indoors|outdoor|outdoors|covered|patio|shade|shaded|air[- ]conditioned|sunscreen|storm|weather|umbrella|breeze|heat)\b/i;
const PARKING_HINT_RX = /\b(?:park|parking|garage|lot|valet|meter|metered|drop[- ]off|trolley)\b/i;

// Detects fabricated first-person visit prose on venues the Wayfind team has
// not personally visited.
const FIRST_PERSON_VISIT_RX = /\b(?:we visited|when we visited|we went|when we went|on our visit|during our visit|we tried|we ordered|our favorite dish|i visited|i went there|when i visited)\b/i;

const str = (v) => (typeof v === "string" && v.trim() ? v.trim() : null);

/**
 * Determine honest sourcing provenance for a place by exact Google place_id.
 * Never fuzzy-matches by name; defaults to clearly sourced editorial copy.
 */
export function placeSourcingProvenance(id) {
  const placeId = str(id);
  let hasTeamVisit = false;
  if (placeId) {
    try {
      const videos = creatorVideosFor({ id: placeId });
      hasTeamVisit = Array.isArray(videos)
        && videos.some((v) => v && typeof v.creator === "string" && TEAM_HANDLES.has(v.creator.toLowerCase()));
    } catch {
      hasTeamVisit = false;
    }
  }
  if (hasTeamVisit) {
    return {
      kind: "team_visit",
      label: "Sourcing: Includes first-hand notes from Wayfind's @cindy.selects video coverage alongside verified venue details and public Google listings. Wayfind is an independent guide, not affiliated with the places listed. Confirm hours and prices before you go.",
    };
  }
  return {
    kind: "editorial_sourced",
    label: "Sourcing: Compiled from Wayfind editorial research, official venue details, and public Google listings (not a personal team visit). Wayfind is an independent guide, not affiliated with the places listed. Confirm hours and prices before you go.",
  };
}

/**
 * True when copy contains an unverified first-person visit claim for a venue
 * that is NOT verified as a team visit.
 */
export function hasUnverifiedFirstPersonClaim(text, sourcingKind = "editorial_sourced") {
  if (sourcingKind === "team_visit") return false;
  return FIRST_PERSON_VISIT_RX.test(String(text || ""));
}

/**
 * Assess how many of the 6 local usefulness dimensions a merged place record
 * currently satisfies using only verified held data (never invented facts).
 */
export function assessPlaceUsefulness(p, { featured = null } = {}) {
  const place = p && typeof p === "object" ? p : {};
  const copy = [place.description, place.standout, place.vibeCheck, place.bestFor, place.localTip, place.watchOut, place.weatherNote]
    .filter((v) => typeof v === "string" && v.trim())
    .join(" ");

  const whyAndWho = Boolean(
    str(place.description) || str(place.standout) || str(place.vibeCheck)
    || str(place.bestFor) || (place.guide && str(place.guide.blurb))
  );
  const budget = Boolean(
    str(place.admission) || place.isFree === true || str(place.priceBand)
    || str(place.priceSummary) || str(place.price)
  );
  const whenToGo = Boolean(
    str(place.bestTime) || str(place.duration) || str(place.seasonalClosure)
    || (Array.isArray(place.hours) && place.hours.length > 0)
  );
  const hasCoords = typeof place.lat === "number" && Number.isFinite(place.lat)
    && typeof place.lng === "number" && Number.isFinite(place.lng)
    && !place.approximate;
  const parking = Boolean(hasCoords || PARKING_HINT_RX.test(copy));
  const weatherNote = Boolean(str(place.weatherNote) || WEATHER_HINT_RX.test(copy));
  const nearbyPairing = Boolean(
    (featured && Array.isArray(featured.nearby) && featured.nearby.length > 0)
    || (featured && featured.city && (featured.city.landing || featured.city.florida))
    || (featured && Array.isArray(featured.culture) && featured.culture.length > 0)
    || (place.guide && str(place.guide.slug))
  );

  const checks = { whyAndWho, budget, whenToGo, parking, weatherNote, nearbyPairing };
  const satisfied = LOCAL_USEFULNESS_CRITERIA.filter((k) => checks[k]);
  const missing = LOCAL_USEFULNESS_CRITERIA.filter((k) => !checks[k]);
  const provenance = place.sourcingKind && place.sourcingLabel
    ? { kind: place.sourcingKind, label: place.sourcingLabel }
    : placeSourcingProvenance(place.id);

  return {
    score: satisfied.length,
    total: LOCAL_USEFULNESS_CRITERIA.length,
    checks,
    satisfied,
    missing,
    provenance,
    unverifiedFirstPerson: hasUnverifiedFirstPersonClaim(copy, provenance.kind),
  };
}
