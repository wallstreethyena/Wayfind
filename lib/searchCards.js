// lib/searchCards.js — search results shaped for the existing PlaceCard.
//
// Places, guides (the site's blogs), and events share one card and one
// order: relevance, quality, distance. A place still needs a real rating.
// A guide or event with a title and an internal page renders on that same
// card with the score left empty. This module does not invent a rating or
// a review count, and it does not read affiliate or sponsor fields.
//
// Order is rankSearchCards. The model is not consulted here. Callers may
// pass filters it already validated.

import { readFileSync, existsSync } from "node:fs";
import path from "node:path";
import { cardComplete, searchEditorialCard } from "./score.js";
import { serveFromInventory } from "./inventoryServe.js";
import { usableSupabaseEnv } from "./atlasPlaceAllowlist.js";
import { GUIDES } from "./guides.js";
import { currentGuides } from "./guideLifecycle.js";
import { cityFromLabel } from "./searchCatalog.js";
import { siteTodayStr } from "./siteTime.js";
import { resolveSearchIntent } from "./searchIntent.js";
import { resolveSpatialMetro } from "./mapLocationTruth.js";
import { COVERED_CITIES } from "./landingCities.js";
import { priceLevelOf } from "./price.js";
import { classifyPlace, classifyEvent, classifyGuide, taxonomyForQuery } from "./searchTaxonomy.js";
import { morningDisplayIdentity } from "./morningIdentity.js";
import { applySearchFilters, isExplicitChildOrScienceVenue, rankSearchCards, searchScore } from "./searchRank.js";
import { searchIndexDocuments } from "./unifiedSearch.js";
import { rankInventory, boxForRadius, LEAN_INVENTORY_FIELDS } from "./inventoryServe.js";
import { singularQuery } from "./searchRank.js";
import { foodTermsFor, carriesFoodTerms, rankFoodWordDocs } from "./searchFoodTerms.js";
import { occurrenceDatesFor, cleanOccurrences } from "./eventOccurrences.js";
import { eventIsOpenRun, EVENT_OPEN_RUN_DAYS, eventLocalClock, eventClockMinutes } from "./eventVisitFacts.js";
import { nextOpenDay, nextScheduledDay, scheduleRule } from "./scheduleNoteDays.js";
import { cardRankScore } from "./searchRank.js";
import { evaluateMomentSemanticEligibility, checkOpenAfterHour } from "./searchSemantics.js";
import { buildSearchDecisionTrace } from "./searchTrace.js";
import { cardToEditorial } from "./atlasCards.js";
import { parseEditorialHours } from "./editorialHoursParser.js";
import { buildOwnedHoursRecord, isUsableOwnedHours, evaluateOwnedHoursStatus } from "./ownedHours.js";
import { detectSearchVibe, selectVibeRows, vibeCandidateFilter, VIBE_RADIUS_MI } from "./searchVibes.js";
import { experienceProfile, isFreeExperience, matchesExperienceFacets, similarExperienceScore } from "./experienceCatalog.js";
import { makePhysicalPlaceIdentity } from "./placeDedupe.js";
import { OWNED_POOL_PAGE, readOwnedCategory } from "./ownedPool.js";
import { isServableRow } from "./servableRow.js";
import { fetchDeadline } from "./fetchDeadline.js";
import { bucketMetro } from "./promoteIndex.js";
import { splitCityQualifier, unsupportedLocationIntent } from "./directSearch.js";
import { parsePlannerDates } from "./plannerParse.js";
import { eventStoredPhotoCredit, eventVenueImageSrc } from "./eventPageImage.js";
import { guideCardPhoto } from "./guideCardPhoto.js";
import { CHRISTMAS_RESEARCH_ALIASES, CHRISTMAS_SEASON_END, christmasResearchEventBySlug, isDbClaimedResearchId, mergeChristmasResearch } from "./christmasResearch.js";
import { eventCalledOff } from "./ticketAvailability.js";
import {
  checkWeekdayOpen, evaluateBudgetConstraint, extractQueryConstraints,
  partitionCandidatesByConstraints, prioritizeExplicitCityDocs,
} from "./searchTruth.js";

const CARD_LIMIT = 12;
const TYPE_FOR_LABEL = {
  food: "restaurant",
  nightlife: "bar",
  attractions: "tourist_attraction",
  family: "amusement_park",
  hotels: "hotel",
  shopping: "shopping_mall",
};

function finite(value) {
  if (value == null || value === "" || typeof value === "boolean") return null;
  const number = Number(value);
  return Number.isFinite(number) ? number : null;
}

function flag(row, signals, key) {
  if (signals && typeof signals[key] === "boolean") return signals[key];
  if (row && typeof row[key] === "boolean") return row[key];
  return null;
}

function supabaseConfig(env) {
  const source = env || {};
  const url = String(source.SUPABASE_URL || source.NEXT_PUBLIC_SUPABASE_URL || "").trim().replace(/\/+$/, "");
  const key = String(source.SUPABASE_SERVICE_ROLE_KEY || source.NEXT_PUBLIC_SUPABASE_ANON_KEY || "").trim();
  return usableSupabaseEnv(url, key) ? { url, key } : null;
}

function readFixture(env) {
  const file = env && typeof env.WAYFIND_SEARCH_CARD_FIXTURE === "string" ? env.WAYFIND_SEARCH_CARD_FIXTURE.trim() : "";
  if (!file || supabaseConfig(env)) return null;
  try {
    const parsed = JSON.parse(readFileSync(file, "utf8"));
    return parsed && typeof parsed === "object" ? parsed : null;
  } catch {
    return null;
  }
}

const DAYTIME_INSTITUTION_TYPES = new Set([
  "museum",
  "art_museum",
  "art_gallery",
  "history_museum",
  "science_museum",
  "children_museum",
  "childrens_museum",
  "zoo",
  "botanical_garden",
  "aquarium",
  "historical_landmark",
  "state_park",
  "national_park",
  "nature_preserve",
  "wildlife_park",
]);

const DAYTIME_INSTITUTION_NAME = /\b(museum|art gallery|botanical|zoo|aquarium|state park|national park|nature center|science center|historic site)\b/i;

const OUTDOOR_VENUE_TYPES = new Set([
  "botanical_garden",
  "garden",
  "tour_agency",
  "boat_tour",
  "marina",
  "park",
  "city_park",
  "dog_park",
  "state_park",
  "national_park",
  "beach",
  "hiking_area",
  "golf_course",
  "miniature_golf_course",
  "water_park",
]);
const OUTDOOR_NAME_PATTERN = /\b(botanical\s*gardens?|leu\s*gardens|charters?|tiki\s*tours?|boat\s*tours?|walking\s*tours?|ghost\s*(adventures?|tours?)|kayak|watersports|airboat|zipline|tiki\s*bar|patio\s*bar|open[\s-]*air|dockside\s*patio)\b/i;

const ADULT_OR_OLDER_VENUE_TYPES = new Set([
  "comedy_club",
  "performing_arts_theater",
  "opera_house",
  "concert_hall",
  "night_club",
  "bar",
  "wine_bar",
  "pub",
  "brewery",
  "banquet_hall",
  "wedding_venue",
  "event_venue",
  "tour_agency",
  "video_arcade",
  "spa",
  "massage_spa",
  "medical_spa",
  "art_gallery",
  "art_museum",
]);
const ADULT_OR_OLDER_NAME_PATTERN = /\b(escape\s*(room|game|reality|artists|adventures)|escapology|can\s+you\s+escape|ghost\s*(adventures?|tours?)|comedy|arcade\s*monsters|gatcha|game\s*over|\bvr\b|virtual\s*reality|axe\s*throwing|tiki\s*tours?|charters?|history\s*center|victory\s*ship|firefighters\s*museum|holocaust|art\s*museum|art\s*center|ringling\s*museum\s*of\s*art|ca'?\s*d'?\s*zan)\b/i;

const LOW_WALKING_EXCLUDE_TYPES = new Set([
  "video_arcade",
  "amusement_center",
  "amusement_park",
  "indoor_playground",
  "bowling_alley",
  "roller_rink",
  "skateboard_park",
  "adventure_sports_center",
]);
const LOW_WALKING_NAME_PATTERN = /\b(arcade|escape\s*(room|game|reality|artists|adventures)|escapology|trampoline|inflata|laser\s*tag|go[\s-]*kart|axe\s*throwing|sky\s*zone|urban\s*air|kids\s*empire)\b/i;

function isDaytimeInstitution(doc) {
  if (!doc || doc.kind !== "place") return false;
  const primary = String(doc.primaryType || "").toLowerCase();
  if (DAYTIME_INSTITUTION_TYPES.has(primary)) return true;
  const types = Array.isArray(doc.types) ? doc.types.map((t) => String(t).toLowerCase()) : [];
  if (types.some((t) => DAYTIME_INSTITUTION_TYPES.has(t))) return true;
  const title = String(doc.title || doc.cardName || "");
  if (DAYTIME_INSTITUTION_NAME.test(title)) return true;
  return false;
}

let atlasEditorialHoursMap = null;

function loadJsonFile(relPath, relUrl) {
  try {
    const p = path.resolve(process.cwd(), relPath);
    if (existsSync(p)) return JSON.parse(readFileSync(p, "utf8"));
  } catch {}
  try {
    return JSON.parse(readFileSync(new URL(relUrl, import.meta.url), "utf8"));
  } catch {
    return null;
  }
}

function getAtlasEditorialHoursMap() {
  if (atlasEditorialHoursMap) return atlasEditorialHoursMap;
  atlasEditorialHoursMap = new Map();
  try {
    const rawCards = loadJsonFile("data/atlas/editorial-cards.json", "../data/atlas/editorial-cards.json");
    for (const card of Array.isArray(rawCards) ? rawCards : []) {
      if (!card || !card.placeId) continue;
      let text = typeof card.hours === "string" ? card.hours.trim() : "";
      if (!text) continue;
      // Handle parenthetical venue-specific exceptions like Ca' d'Zan:
      // "(Thu to 8pm; Ca'd'Zan closes at 5pm)" -> Ca' d'Zan closes at 17:00 daily
      if (/ca['\u2019]d['\u2019]?\s*zan/i.test(card.name || "") || card.placeId === "ChIJpXGK53VC24gRWMneFVtK6hY") {
        text = text.replace(/\(Thu to 8pm;\s*Ca'?d'?Zan closes at 5pm\)/i, "");
      }
      const ed = cardToEditorial({ ...card, hours: text });
      const parsed = parseEditorialHours(ed || text);
      if (!parsed.ok || parsed.confidence === "PROSE_ONLY" || !Array.isArray(parsed.periods) || !parsed.periods.length) {
        continue;
      }
      const record = buildOwnedHoursRecord({
        periods: parsed.periods,
        weekdayDescriptions: parsed.weekdayDescriptions,
        lat: card.lat,
        lng: card.lng,
        source: "editorial_curated",
        verifiedAt: "2026-11-13T00:00:00Z",
      });
      if (record) {
        if (Array.isArray(parsed.specialHours) && parsed.specialHours.length > 0) {
          record.specialHours = parsed.specialHours;
        }
        atlasEditorialHoursMap.set(card.placeId, record);
      }
    }
  } catch {
    // Ignore read errors
  }
  return atlasEditorialHoursMap;
}

function resolveDocOwnedHours(row, signals) {
  if (signals && signals.owned_hours && typeof signals.owned_hours === "object") return signals.owned_hours;
  if (row && row.ownedHours && typeof row.ownedHours === "object") return row.ownedHours;
  if (row && row.regularOpeningHours && Array.isArray(row.regularOpeningHours.periods) && row.regularOpeningHours.periods.length) {
    return {
      schema: 1,
      periods: row.regularOpeningHours.periods,
      weekdayDescriptions: Array.isArray(row.regularOpeningHours.weekdayDescriptions) ? row.regularOpeningHours.weekdayDescriptions : [],
      timezone: "America/New_York",
      source: row._ownedHoursSource || "owned",
      verifiedAt: row._ownedHoursVerifiedAt || new Date().toISOString(),
      expiresAt: null,
    };
  }
  const placeId = row && (row.place_id || row.id);
  if (placeId) {
    const map = getAtlasEditorialHoursMap();
    const edHours = map.get(placeId);
    if (edHours) return edHours;
  }
  return null;
}

function placeDoc(row) {
  if (!row) return null;
  const name = String(row.name || row.title || "").trim();
  const id = String(row.place_id || row.id || "").trim();
  if (!name || !id) return null;
  const signals = row.signals || {};
  const rating = finite(signals.rating != null ? signals.rating : row.rating);
  const reviews = finite(signals.reviews != null ? signals.reviews : row.reviews);
  const nav = classifyPlace({
    name,
    category: row.category,
    tags: row.tags,
    primary_type: row.primary_type || row.primaryType,
    google_types: row.google_types || row.types,
  });
  const lat = finite(row.lat != null ? row.lat : row.location && (row.location.latitude ?? row.location.lat));
  const lng = finite(row.lng != null ? row.lng : row.location && (row.location.longitude ?? row.location.lng));
  return {
    kind: "place",
    id,
    title: name,
    cardName: name,
    href: null,
    nav,
    experienceProfile: experienceProfile(row, { kind: "place" }),
    category: nav && nav.category,
    keywords: [...(Array.isArray(row.tags) ? row.tags : []), ...(Array.isArray(row.cuisines) ? row.cuisines : []), row.primary_type || row.primaryType, row.locality].filter(Boolean),
    rating: rating != null && rating > 0 ? rating : null,
    reviews: reviews != null && reviews > 0 ? reviews : 0,
    lat,
    lng,
    types: row.google_types || row.types || [],
    primaryType: row.primary_type || row.primaryType || null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    address: row.locality || row.address || "",
    locality: row.locality || "",
    postalCity: row.postal_city || row.postalCity || signals.postal_city || signals.postalCity || "",
    formattedAddress: row.formattedAddress || signals.official_address || row.address || "",
    editorial: row.editorial || row.summary || signals.editorial || "",
    priceDollars: finite(row.priceDollars != null ? row.priceDollars : row.fromPrice),
    line: "",
    priceNum: priceLevelOf(signals.priceNum != null ? signals.priceNum : row.priceNum != null ? row.priceNum : row.priceLevel),
    servesWine: flag(row, signals, "servesWine"),
    servesCocktails: flag(row, signals, "servesCocktails"),
    reservable: flag(row, signals, "reservable"),
    dineIn: flag(row, signals, "dineIn"),
    ownedHours: resolveDocOwnedHours(row, signals),
    free: row.is_free === true || row.free === true,
  };
}

function ownedDoc(place) {
  if (!place || !place.id) return null;
  const name = typeof place.displayName === "string" ? place.displayName : place.displayName && place.displayName.text;
  const doc = placeDoc({
    id: place.id,
    name: name || place.name,
    lat: place.location && (place.location.latitude ?? (typeof place.location.lat === "function" ? place.location.lat() : place.location.lat)),
    lng: place.location && (place.location.longitude ?? (typeof place.location.lng === "function" ? place.location.lng() : place.location.lng)),
    category: place.category,
    primaryType: place.primaryType,
    types: place.types,
    tags: place.tags,
    cuisines: place.cuisines,
    editorial: place.editorial || place.editorialSummary?.text,
    kid_friendly: place.kid_friendly,
    is_free: place.is_free,
    rating: place.rating,
    reviews: place.userRatingCount != null ? place.userRatingCount : place.reviews,
    locality: place.locality || "",
    postal_city: place.postal_city || place.postalCity || "",
    address: place.address || place.formattedAddress || "",
    formattedAddress: place.formattedAddress || place.address || "",
    priceLevel: place.priceLevel,
    servesWine: place.servesWine,
    servesCocktails: place.servesCocktails,
    reservable: place.reservable,
    dineIn: place.dineIn,
    ownedHours: place.ownedHours,
    regularOpeningHours: place.regularOpeningHours,
    _ownedHoursSource: place._ownedHoursSource,
    _ownedHoursVerifiedAt: place._ownedHoursVerifiedAt,
  });
  if (doc && place.matchKind === "verified-dish" && place.verifiedDish) doc.keywords.push(place.verifiedDish);
  return doc;
}

function addIsoDays(dayStr, n) {
  const [y, m, d] = String(dayStr).split("-").map(Number);
  const dt = new Date(Date.UTC(y, m - 1, d + n));
  return `${dt.getUTCFullYear()}-${String(dt.getUTCMonth() + 1).padStart(2, "0")}-${String(dt.getUTCDate()).padStart(2, "0")}`;
}

function eventDoc(row) {
  if (!row) return null;
  const title = String(row.event_name || row.short_title || row.title || "").trim();
  if (!title) return null;
  const profile = experienceProfile(row, { kind: "event" });
  const nav = classifyEvent(row) || (profile?.category
    ? { category: profile.category, sub: profile.subcategory || "all", via: "event" } : null);
  const venue = String(row.venue_name || row.venue || "").trim();
  const rating = finite(row.rating);
  const reviews = finite(row.reviews);
  const id = String(row.place_id || "").trim();
  const eventId = row.event_id ? String(row.event_id).trim() : null;
  const startDate = /^\d{4}-\d{2}-\d{2}$/.test(String(row.start_date || "")) ? String(row.start_date) : null;
  const endDate = /^\d{4}-\d{2}-\d{2}$/.test(String(row.end_date || "")) ? String(row.end_date) : null;
  const occurrenceDates = occurrenceDatesFor(row);
  const visitSchedule = row.visit_schedule || row.visitSchedule || null;
  const recurringSchedule = row.recurring_schedule || row.recurringSchedule || null;
  const closedDates = cleanOccurrences([
    ...(Array.isArray(row.closed_dates) ? row.closed_dates : []),
    ...(Array.isArray(row.exception_dates) ? row.exception_dates : []),
  ]);
  const canceledDates = cleanOccurrences([
    ...(Array.isArray(row.canceled_dates) ? row.canceled_dates : []),
    ...(Array.isArray(row.cancelled_dates) ? row.cancelled_dates : []),
  ]);
  const storedPhoto = eventStoredPhotoCredit(row);
  return {
    kind: "event",
    id: id || `event:${eventId || row.slug || title}`,
    eventId,
    placeId: id || null,
    slug: row.slug || null,
    eventStatus: row.event_status || row.status || null,
    title,
    cardName: venue || title,
    href: row.slug ? `/florida-events/${row.slug}` : null,
    nav,
    experienceProfile: profile,
    photo: (storedPhoto && storedPhoto.src) || eventVenueImageSrc(row),
    ...(storedPhoto && storedPhoto.text ? { photoAttr: storedPhoto.text, photoAttrHref: storedPhoto.href } : {}),
    category: nav && nav.category,
    keywords: [row.category, row.subcategory, ...(Array.isArray(row.tags) ? row.tags : []), title].filter(Boolean),
    rating: rating != null && rating > 0 ? rating : null,
    reviews: reviews != null && reviews > 0 ? reviews : 0,
    lat: row.approx === true && row.venue_lat == null ? null : finite(row.venue_lat != null ? row.venue_lat : row.lat),
    lng: row.approx === true && row.venue_lng == null ? null : finite(row.venue_lng != null ? row.venue_lng : row.lng),
    approx: row.approx === true,
    types: row.google_types || row.types || [],
    primaryType: row.primary_type || row.primaryType || null,
    tags: Array.isArray(row.tags) ? row.tags : [],
    address: row.city || "",
    line: "",
    city_slug: (cityFromLabel(row.city) || {}).slug || null,
    seasonUndated: row.season_undated === true,
    closingUnannounced: row.closing_unannounced === true,
    free: isFreeExperience(row, { kind: "event" }),
    startDate,
    endDate,
    startTime: row.start_time || row.startTime || row.time || "",
    endTime: row.end_time || row.endTime || "",
    overnight: row.overnight === true || Boolean((visitSchedule || recurringSchedule)?.overnight),
    timezone: row.timezone || (visitSchedule || recurringSchedule)?.timezone || null,
    occurrenceDates,
    closedDates,
    canceledDates,
    selectNights: row.select_nights === true || row.selectNights === true,
    scheduleNote: typeof (row.schedule_note ?? row.scheduleNote) === "string" ? String(row.schedule_note ?? row.scheduleNote) : "",
    verifyNote: typeof (row.verify_note ?? row.verifyNote) === "string" ? String(row.verify_note ?? row.verifyNote) : "",
    visitSchedule,
    recurringSchedule,
  };
}

function scheduleAllowsDay(schedule, day) {
  if (!schedule || typeof schedule !== "object") return true;
  if (Array.isArray(schedule.excluded_dates) && schedule.excluded_dates.includes(day)) return false;
  if (Array.isArray(schedule.closed_dates) && schedule.closed_dates.includes(day)) return false;
  if (Array.isArray(schedule.exception_dates) && schedule.exception_dates.includes(day)) return false;
  if (Array.isArray(schedule.canceled_dates) && schedule.canceled_dates.includes(day)) return false;
  if (Array.isArray(schedule.cancelled_dates) && schedule.cancelled_dates.includes(day)) return false;
  if (schedule.date_hours && typeof schedule.date_hours === "object") {
    if (Object.prototype.hasOwnProperty.call(schedule.date_hours, day)) {
      return Array.isArray(schedule.date_hours[day]) && schedule.date_hours[day].length > 0;
    }
    if (schedule.dates_only) return false;
  }
  if (schedule.weekday_hours && typeof schedule.weekday_hours === "object") {
    const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
    const sessions = schedule.weekday_hours[dow] ?? schedule.weekday_hours[String(dow)];
    return Array.isArray(sessions) && sessions.length > 0;
  }
  if (Array.isArray(schedule.weekdays) && schedule.weekdays.length > 0) {
    const dow = new Date(`${day}T12:00:00Z`).getUTCDay();
    return schedule.weekdays.includes(dow);
  }
  return true;
}

function eventDayConfirmed(doc, dayStr) {
  if (!doc || !/^\d{4}-\d{2}-\d{2}$/.test(String(dayStr || ""))) return null;
  if (/^(?:cancel+ed|postponed)$/i.test(String(doc.eventStatus || doc.event_status || ""))) return false;
  if (Array.isArray(doc.canceledDates) && doc.canceledDates.includes(dayStr)) return false;
  if (Array.isArray(doc.closedDates) && doc.closedDates.includes(dayStr)) return false;
  const schedule = doc.visitSchedule || doc.visit_schedule || doc.recurringSchedule || doc.recurring_schedule || null;
  if (!scheduleAllowsDay(schedule, dayStr)) return false;
  if (Array.isArray(doc.occurrenceDates) && doc.occurrenceDates.length) {
    return doc.occurrenceDates.includes(dayStr);
  }
  if (doc.startDate) {
    const openRun = eventIsOpenRun({
      start_date: doc.startDate,
      end_date: doc.endDate,
      schedule_note: doc.scheduleNote,
      verify_note: doc.verifyNote,
    });
    const effectiveEnd = doc.endDate || (openRun ? addIsoDays(doc.startDate, EVENT_OPEN_RUN_DAYS) : doc.startDate);
    if (doc.startDate > dayStr) return false;
    if (effectiveEnd && effectiveEnd < dayStr) return false;
    if (schedule && (schedule.date_hours || schedule.weekday_hours || Array.isArray(schedule.weekdays))) {
      return true;
    }
    if (doc.selectNights) {
      const rowShape = {
        start_date: doc.startDate,
        end_date: effectiveEnd,
        select_nights: true,
        schedule_note: doc.scheduleNote || "",
      };
      const rule = scheduleRule(rowShape);
      if (rule.kind === "open") return doc.startDate === dayStr && (!doc.endDate || doc.endDate === doc.startDate);
      return nextScheduledDay(rowShape, dayStr, dayStr) === dayStr;
    }
    if (doc.scheduleNote) {
      return nextOpenDay({
        start_date: doc.startDate,
        end_date: effectiveEnd,
        select_nights: false,
        schedule_note: doc.scheduleNote || "",
      }, dayStr, dayStr) === dayStr;
    }
    return true;
  }
  if (doc.endDate && doc.endDate < dayStr) return false;
  return null;
}

/** True when active on `dayStr`, false when explicitly not yet open / not running on `dayStr`, null when undated. */
export function eventActiveOnDay(doc, dayStr, { nowMs = null } = {}) {
  if (!doc || doc.kind !== "event" || !/^\d{4}-\d{2}-\d{2}$/.test(String(dayStr || ""))) return null;
  if (/^(?:cancel+ed|postponed)$/i.test(String(doc.eventStatus || doc.event_status || ""))) return false;
  if (nowMs != null) {
    const clock = eventLocalClock({ ...doc, visit_schedule: doc.visitSchedule || doc.visit_schedule || doc.recurringSchedule }, new Date(nowMs));
    const endClock = eventClockMinutes(doc.endTime || doc.end_time);
    const startClock = eventClockMinutes(doc.startTime || doc.start_time);
    const isOvernight = endClock != null && endClock > 0 && ((startClock != null && endClock < startClock) || endClock <= 240 || doc.overnight === true);
    if (clock && clock.day === dayStr) {
      if (isOvernight && clock.minute < endClock && eventDayConfirmed(doc, addIsoDays(dayStr, -1)) === true) {
        return true;
      }
      if (!isOvernight && endClock != null && endClock > 0 && (startClock == null || endClock > startClock) && clock.minute > endClock) {
        return false;
      }
    }
  }
  return eventDayConfirmed(doc, dayStr);
}

const REVIEWED_GUIDE_PHOTO_RUNGS = new Set(["hero", "pick", "illustrative-hero"]);

function guideSlugOf(doc, slug) {
  if (typeof slug === "string" && slug) return slug;
  const href = doc && typeof doc.href === "string" ? doc.href : "";
  const fromHref = /^\/guides\/([a-z0-9-]+)\/?$/.exec(href);
  if (fromHref) return fromHref[1];
  const id = doc && typeof doc.id === "string" ? doc.id : "";
  const fromId = /^guide:([a-z0-9-]+)$/.exec(id);
  return fromId ? fromId[1] : "";
}

// Pair a reviewed guide photo with the credit for that exact file. The
// Google place-photo rung and the monogram remain outside guide search.
function reviewedGuidePhoto(slug, placeIds) {
  const id = typeof slug === "string" ? slug : "";
  if (!id) return null;
  let art;
  try {
    art = guideCardPhoto({
      slug: id,
      placeIds: Array.isArray(placeIds) ? placeIds.filter((placeId) => typeof placeId === "string" && placeId) : [],
    });
  } catch {
    return null;
  }
  const src = art && typeof art.src === "string" ? art.src : "";
  if (!src || !REVIEWED_GUIDE_PHOTO_RUNGS.has(art.rung) || !src.startsWith("/guides/")) return null;
  return { photo: src, ...(art.credit ? { photoAttr: art.credit, photoAttrHref: art.creditHref } : {}) };
}

function guideRecords(today) {
  const docs = [];
  for (const [slug, guide] of Object.entries(currentGuides(GUIDES, today))) {
    if (!guide || !guide.title) continue;
    const nav = classifyGuide(guide);
    const placeIds = (guide.picks || []).map((pick) => pick && pick.placeId).filter(Boolean);
    const guidePhoto = reviewedGuidePhoto(slug, placeIds);
    docs.push({
      kind: "guide",
      id: `guide:${slug}`,
      title: guide.title,
      cardName: guide.title,
      href: `/guides/${slug}`,
      nav,
      category: nav && nav.category,
      keywords: [guide.keyword, guide.region, ...(guide.relatedKeywords || [])].filter(Boolean),
      rating: null,
      reviews: 0,
      lat: null,
      lng: null,
      types: [],
      primaryType: null,
      tags: [],
      address: guide.region || "",
      line: "",
      placeIds,
      city_slug: (cityFromLabel(guide.region) || {}).slug || null,
      ...guidePhoto,
    });
  }
  return docs;
}

function milesBetween(lat, lng, city) {
  if (!city || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;
  const p = Math.PI / 180;
  const dLat = (lat - city.lat) * p;
  const dLng = (lng - city.lng) * p;
  const s = Math.sin(dLat / 2) ** 2 + Math.cos(city.lat * p) * Math.cos(lat * p) * Math.sin(dLng / 2) ** 2;
  return (2 * 6371000 * Math.asin(Math.min(1, Math.sqrt(s)))) / 1609.344;
}

function safeHref(href) {
  return typeof href === "string" && href.startsWith("/") && !href.startsWith("//") && !href.includes("\\") && href.length <= 240 ? href : null;
}

function toCard(doc, city, { nowMs, includePlannerHours = false } = {}) {
  if (!doc || !doc.id) return null;
  const name = String(doc.cardName || doc.title || "").trim();
  const lat = finite(doc.lat);
  const lng = finite(doc.lng);
  const href = safeHref(doc.href);
  const editorial = doc.kind === "guide" || doc.kind === "event";
  if (!name) return null;
  if (!editorial && (lat == null || lng == null)) return null;
  if (editorial && !href) return null;
  const types = Array.isArray(doc.types) ? doc.types.filter(Boolean) : [];
  let primaryType = doc.primaryType || null;
  if (!primaryType && !types.length && doc.nav && TYPE_FOR_LABEL[doc.nav.category]) primaryType = TYPE_FOR_LABEL[doc.nav.category];
  const line = doc.cardName && doc.cardName !== doc.title ? doc.title : doc.line || "";
  const guidePhoto = doc.kind === "guide" ? (
    doc.photo
      ? { photo: doc.photo, ...(doc.photoAttr ? { photoAttr: doc.photoAttr, photoAttrHref: doc.photoAttrHref } : {}) }
      : reviewedGuidePhoto(guideSlugOf(doc), doc.placeIds)
  ) : null;
  const photo = guidePhoto || (doc.photo ? {
    photo: doc.photo,
    ...(doc.photoAttr ? { photoAttr: doc.photoAttr, photoAttrHref: doc.photoAttrHref } : {}),
  } : null);
  const card = {
    id: String(doc.id),
    name,
    lat,
    lng,
    rating: finite(doc.rating) != null && finite(doc.rating) > 0 ? finite(doc.rating) : null,
    reviews: finite(doc.reviews) != null && finite(doc.reviews) > 0 ? finite(doc.reviews) : 0,
    types,
    primaryType,
    tags: Array.isArray(doc.tags) ? doc.tags : [],
    distMi: milesBetween(lat, lng, city),
    address: doc.address || "",
    href: doc.kind === "place" ? null : href,
    kind: doc.kind || "place",
    line,
    navCategory: doc.nav ? doc.nav.category : null,
    ...(doc.cityScope ? { cityScope: doc.cityScope } : {}),
    ...(doc.outerCity ? { outerCity: doc.outerCity } : {}),
    ...(Array.isArray(doc.confirmationReasons) && doc.confirmationReasons.length ? { confirmationReasons: doc.confirmationReasons } : {}),
    ...(doc.experienceProfile ? { experienceProfile: doc.experienceProfile } : {}),
    ...photo,
    ...(doc.kind === "event" ? {
      ...(doc.eventId ? { event_id: doc.eventId } : {}),
      ...(doc.placeId ? { place_id: doc.placeId } : {}),
      event_name: doc.title,
      ...(doc.slug ? { slug: doc.slug } : {}),
      ...(doc.eventStatus ? { event_status: doc.eventStatus } : {}),
      ...(doc.startDate ? { start_date: doc.startDate } : {}),
      ...(doc.seasonUndated ? { season_undated: true } : {}),
      ...(doc.closingUnannounced ? { closing_unannounced: true } : {}),
      ...(doc.endDate ? { end_date: doc.endDate } : {}),
      ...(doc.startTime ? { start_time: doc.startTime } : {}),
      ...(doc.endTime ? { end_time: doc.endTime } : {}),
      ...(doc.overnight ? { overnight: true } : {}),
      ...(doc.timezone ? { timezone: doc.timezone } : {}),
      ...(doc.scheduleNote ? { schedule_note: doc.scheduleNote } : {}),
      ...(doc.selectNights ? { select_nights: true } : {}),
      ...(Array.isArray(doc.occurrenceDates) && doc.occurrenceDates.length ? { occurrence_dates: doc.occurrenceDates } : {}),
      ...(Array.isArray(doc.closedDates) && doc.closedDates.length ? { closed_dates: doc.closedDates } : {}),
      ...(Array.isArray(doc.canceledDates) && doc.canceledDates.length ? { canceled_dates: doc.canceledDates } : {}),
      ...(doc.visitSchedule ? { visit_schedule: doc.visitSchedule } : {}),
      ...(doc.recurringSchedule ? { recurring_schedule: doc.recurringSchedule } : {}),
      ...(doc.approx === true ? { approx: true } : {}),
      ...(doc.free === true ? { is_free: true } : {}),
    } : {}),
  };
  const effectiveNow = Number.isFinite(nowMs) ? nowMs : Date.now();
  if (doc.kind === "place") {
    const verified = Boolean(doc.ownedHours && isUsableOwnedHours(doc.ownedHours, effectiveNow));
    if (includePlannerHours && verified) card.ownedHours = doc.ownedHours;
    const st = verified ? evaluateOwnedHoursStatus(doc.ownedHours, effectiveNow) : null;
    const isConfirmedOpen = Boolean(st && st.open === true);
    card.hoursVerified = verified;
    card.hoursState = isConfirmedOpen ? "confirmed_open" : "unknown";
    if (isConfirmedOpen) {
      card.openNow = true;
    }
  }
  if (searchEditorialCard(card)) return card;
  return cardComplete(card) ? card : null;
}

function indexDoc(row) {
  if (!row || (row.kind !== "guide" && row.kind !== "event")) return null;
  const title = String(row.title || "").trim();
  const href = safeHref(row.href);
  if (!title || !href) return null;
  const keywords = Array.isArray(row.keywords) ? row.keywords.map(String) : [];
  const nav = row.kind === "guide"
    ? classifyGuide({ title, keyword: keywords.join(" "), region: row.city_name, relatedKeywords: keywords })
    : classifyEvent({ category: row.category, tags: keywords, event_name: title });
  return {
    kind: row.kind,
    id: `${row.kind}:${href}`,
    title,
    cardName: title,
    href,
    nav,
    category: nav && nav.category,
    keywords,
    rating: null,
    reviews: 0,
    lat: finite(row.lat),
    lng: finite(row.lng),
    types: [],
    primaryType: null,
    tags: keywords,
    address: row.city_name || "",
    line: "",
    city_slug: row.city_slug || null,
    free: row.price_band === "free",
  };
}

async function loadInventory(taxonomy, city, env) {
  if (!taxonomy || taxonomy.mode !== "category" || !city) return [];
  const config = supabaseConfig(env);
  if (!config) return [];
  const radius = Math.round((Math.min(Number(taxonomy.radiusMi) || 40, 45)) * 1609.344);
  const pool = Number(taxonomy.pool) > 0 ? Number(taxonomy.pool) : 24;
  const seen = new Set();
  const calls = [];
  const add = (cat, sub) => {
    const key = `${cat}:${sub || "all"}`;
    if (!cat || seen.has(key)) return;
    seen.add(key);
    calls.push(
      serveFromInventory(cat, city.lat, city.lng, radius, pool, sub || "all", { env: config })
        .then((rows) => (Array.isArray(rows) ? rows.map((r) => ({ ...r, category: r.category || cat })) : []))
        .catch(() => [])
    );
  };
  for (const cat of taxonomy.allowGeneral || []) add(cat, "all");
  if ((taxonomy.subs || []).length) {
    for (const pair of taxonomy.subs) {
      const [cat, sub] = Array.isArray(pair) ? pair : String(pair).split(":");
      if ((taxonomy.allowGeneral || []).includes(cat)) continue;
      add(cat, sub);
    }
  } else {
    for (const cat of taxonomy.categories || []) add(cat, "all");
  }
  for (const extra of taxonomy.also || []) add(extra[0], extra[1]);
  const groups = await Promise.all(calls);
  return groups.flat().map(ownedDoc).filter(Boolean);
}

const TEXT_POOL_RADIUS_MI = 25;
const TEXT_POOL_ROWS = 500;
const TEXT_STOP = new Set(["a", "an", "and", "at", "in", "of", "the", "near", "me"]);
const CONVERSATIONAL_LOOKUP = /^(?:(?:(?:somewhere|anywhere|place) (?:to|i can|i could)|where (?:(?:can|could|should) i|to)|i (?:want|would like) to) (?:order|get|grab|try|have|drink|eat)|(?:im )?looking for|i (?:want|would like)|find me) (?:a |an |some )?/;
const OPTIONAL_READING_CONTEXT = /^(?:and |while i )(?:read(?: a (?:book|paperback))?|flip through a (?:book|paperback)|(?:somewhere to )?sit(?: down)?(?: with a (?:book|paperback))?|relax)$/;
const COFFEE_ALIASES = new Set(["coffee", "cafe", "cafes", "coffeeshop", "cortado", "espresso", "latte", "cappuccino"]);
const COFFEE_TERMS = { names: new Set(["coffee", "cafe", "coffeehouse"]), cuisines: new Set(["coffee", "cafe"]) };

function conversationalFoodTopic(text, constraints) {
  const prefix = text.match(CONVERSATIONAL_LOOKUP);
  if (!prefix || Object.values(constraints).some(Boolean)) return null;
  const topic = text.slice(prefix[0].length).match(/^([a-z]+)(?: (.+))?$/);
  // Unknown trailing text can be a requirement or an unsupported city.
  if (!topic || (topic[2] && !OPTIONAL_READING_CONTEXT.test(topic[2]))) return null;
  const query = COFFEE_ALIASES.has(topic[1]) ? "coffee" : singularQuery(topic[1]);
  const food = query === "coffee" ? COFFEE_TERMS : foodTermsFor(query);
  return food ? { query, food } : null;
}

function foldWord(text) {
  return String(text || "").normalize("NFKD").replace(/[\u0300-\u036f]/g, "").replace(/[\u2018\u2019'`]/g, "").toLowerCase().replace(/[^a-z0-9]+/g, " ").trim();
}

let christmasResearchIndex = null;

function getChristmasResearchIndex() {
  if (christmasResearchIndex) return christmasResearchIndex;
  christmasResearchIndex = { byPlaceId: new Map(), entries: [] };
  try {
    const raw = loadJsonFile("data/christmas-2026-research.json", "../data/christmas-2026-research.json");
    const list = Array.isArray(raw) ? raw : [];
    christmasResearchIndex.entries = list;
    for (const item of list) {
      if (item && item.place_id) {
        christmasResearchIndex.byPlaceId.set(item.place_id, item);
      }
    }
  } catch {
    // Ignore read errors
  }
  return christmasResearchIndex;
}

function cleanHolidayText(text) {
  return foldWord(String(text || "").replace(/\([^)]*\)/g, " "));
}

function matchChristmasResearch(doc) {
  if (!doc) return null;
  const idx = getChristmasResearchIndex();
  if (doc.id && idx.byPlaceId.has(doc.id)) {
    return idx.byPlaceId.get(doc.id);
  }
  const titleFolded = cleanHolidayText(doc.title || doc.cardName || "");
  if (!titleFolded || titleFolded.length < 3) return null;
  const GENERIC_HOLIDAY_DESCRIPTORS = /^(tree lighting|holiday lights|christmas lights|christmas parade|boat parade|light display|winter wonderland|holiday market|select nights|\d+(st|nd|rd|th).*)$/i;
  for (const entry of idx.entries) {
    const docCity = foldWord(doc.city || "");
    const entryCity = foldWord(entry.city || "");
    if (docCity && entryCity && docCity !== entryCity && !docCity.includes(entryCity) && !entryCity.includes(docCity)) {
      continue;
    }

    const rawEvent = String(entry.event_name || "");
    const eventFolded = cleanHolidayText(rawEvent);
    const parenMatch = /\(([^)]+)\)/.exec(rawEvent);
    const parenFolded = parenMatch ? foldWord(parenMatch[1]) : "";
    const venueFolded = cleanHolidayText(String(entry.venue_name || "").split(",")[0]);
    const orgFolded = cleanHolidayText(entry.organizer || "");

    if (eventFolded && eventFolded.length >= 4 && (titleFolded.includes(eventFolded) || eventFolded.includes(titleFolded))) {
      return entry;
    }
    if (parenFolded && parenFolded.length >= 16 && !GENERIC_HOLIDAY_DESCRIPTORS.test(parenFolded) && (titleFolded.includes(parenFolded) || parenFolded.includes(titleFolded))) {
      return entry;
    }
    if (orgFolded && orgFolded.length >= 4 && (titleFolded.includes(orgFolded) || orgFolded.includes(titleFolded))) {
      return entry;
    }
    if (venueFolded && venueFolded.length >= 4 && (titleFolded === venueFolded || venueFolded.includes(titleFolded))) {
      return entry;
    }
  }
  return null;
}

function closesBeforeEvening(timeStr) {
  if (!timeStr) return false;
  const m = /(?:to|until|-|–)\s*(\d{1,2})(?::(\d{2}))?\s*(am|pm)?/i.exec(String(timeStr));
  if (m) {
    let h = Number(m[1]);
    const min = m[2] ? Number(m[2]) : 0;
    const mer = m[3] ? m[3].toLowerCase() : (h < 8 ? "pm" : "am");
    if (mer === "pm" && h < 12) h += 12;
    if (mer === "am" && h === 12) h = 0;
    const totalMinutes = h * 60 + min;
    return totalMinutes <= 1080;
  }
  return false;
}

function textTokens(query) {
  return foldWord(query).split(" ").filter((t) => t.length > 1 && !TEXT_STOP.has(t)).map((t) => singularQuery(t));
}

/** Every query word is in the name, or in the row's own cuisine / primary type words. */
export function rowCarriesQuery(row, tokens) {
  if (!row || !tokens.length) return false;
  const nameWords = new Set(foldWord(row.name).split(" ").map((w) => singularQuery(w)));
  const vocab = new Set();
  for (const c of Array.isArray(row.cuisines) ? row.cuisines : []) for (const w of foldWord(c).split(" ")) if (w) vocab.add(singularQuery(w));
  for (const w of foldWord(String(row.primary_type || "").replace(/_/g, " ")).split(" ")) if (w) vocab.add(singularQuery(w));
  return tokens.every((t) => nameWords.has(t) || vocab.has(t));
}

// A word search ("tacos") reads the owned rows NEAR the searched city whose
// name, cuisine or primary type carries the word. directSearch only serves
// rows refreshed in the last 30 days and (for names) needs the exact plural,
// so most nearby taco places never reached the cards and the three fresh
// ones left were 28 to 35 miles out. Same serving gates as the Food tab
// (rankInventory: open, not excluded, really rated, inside the radius).
function textApostropheStem(lead, rawQuery) {
  if (!lead || !rawQuery) return "";
  const parts = String(rawQuery)
    .normalize("NFKD")
    .replace(/[\u0300-\u036f]/g, "")
    .toLowerCase()
    .split(/[^a-z0-9]+/)
    .map((p) => singularQuery(p))
    .filter((p) => p.length >= 3 && !TEXT_STOP.has(p) && /^[a-z0-9]+$/.test(p) && lead.includes(p) && p !== lead)
    .sort((a, b) => b.length - a.length);
  return parts[0] || "";
}

async function loadTextInventory(query, city, env, fetchImpl, { rawQuery = query, food = foodTermsFor(query), signal } = {}) {
  const config = supabaseConfig(env);
  const tokens = textTokens(query);
  if (!config || !city || !tokens.length || tokens.some((t) => !/^[a-z0-9]+$/.test(t))) return [];
  const radiusM = Math.round(TEXT_POOL_RADIUS_MI * 1609.344);
  const box = boxForRadius(city.lat, city.lng, radiusM);
  const lead = [...tokens].sort((a, b) => b.length - a.length)[0];
  const apoStem = !food ? textApostropheStem(lead, rawQuery) : "";
  // A food word reads its names and its cuisines (tacos -> taco names + mexican).
  const orClauses = food
    ? [...food.names].map((n) => `name.ilike.*${n}*`)
      .concat([...new Set([...food.cuisines, ...food.names])].map((c) => `primary_type.ilike.*${c}*`))
      .concat([...food.cuisines].map((c) => `cuisines.cs.{${c}}`))
    : [
      `name.ilike.*${lead}*`,
      ...(apoStem ? [`name.ilike.*${apoStem}*`] : []),
      `primary_type.ilike.*${lead}*`,
      `cuisines.cs.{${lead}}`,
    ];
  try {
    const url = new URL("/rest/v1/wf_inventory", config.url);
    url.searchParams.set("select", `${LEAN_INVENTORY_FIELDS.replace(",photo_ref", "")}`);
    url.searchParams.set("lat", `gte.${box.minLat.toFixed(5)}`);
    url.searchParams.append("lat", `lte.${box.maxLat.toFixed(5)}`);
    url.searchParams.set("lng", `gte.${box.minLng.toFixed(5)}`);
    url.searchParams.append("lng", `lte.${box.maxLng.toFixed(5)}`);
    url.searchParams.set("or", `(${orClauses.join(",")})`);
    url.searchParams.set("order", "place_id.asc");
    url.searchParams.set("limit", String(TEXT_POOL_ROWS));
    const response = await (fetchImpl || fetch)(url, { headers: { apikey: config.key, Authorization: `Bearer ${config.key}` }, cache: "no-store", signal });
    if (!response || !response.ok) return [];
    const rows = await response.json();
    if (!Array.isArray(rows)) return [];
    const carried = rows.filter((row) => (food
      ? carriesFoodTerms({ name: row.name, cuisines: row.cuisines, primaryType: row.primary_type }, food)
      : rowCarriesQuery(row, tokens)));
    return rankInventory(carried, city.lat, city.lng, radiusM, TEXT_POOL_ROWS).map(ownedDoc).filter(Boolean);
  } catch {
    return [];
  }
}

function searchToken(query) {
  const parts = String(query || "").toLowerCase().split(/[^a-z0-9]+/).filter((part) => part.length >= 4);
  parts.sort((a, b) => b.length - a.length);
  return parts[0] || "";
}

function areDistinctMetros(m1, m2) {
  if (!m1 || !m2 || m1 === m2 || m1 === "florida" || m2 === "florida") return false;
  if ((m1 === "tampa" && m2 === "sarasota") || (m1 === "sarasota" && m2 === "tampa")) {
    return false;
  }
  return true;
}

async function loadEvents(query, taxonomy, env, fetchImpl, { city, intentId, todayStr } = {}) {
  if (taxonomy && taxonomy.mode === "category") return [];
  const config = supabaseConfig(env);
  const token = searchToken(query) || (taxonomy && taxonomy.keywords && taxonomy.keywords[0]) || "";
  if (!config || !/^[a-z0-9]+$/.test(token)) return [];
  const fetchFn = fetchImpl || fetch;
  const isChristmas = intentId === "christmas" || token === "christmas";
  try {
    const url = new URL("/rest/v1/wf_events", config.url);
    url.searchParams.set("select", "event_id,slug,event_name,short_title,city,category,subcategory,tags,audience,lat,lng,place_id,venue,event_status,ticket_status,start_date,end_date,start_time,end_time,timezone,select_nights,schedule_note,is_free,price_band,admission_offer,price_min,price_max,minimum_age");
    url.searchParams.set("or", isChristmas
      ? "(event_name.ilike.*christmas*,event_name.ilike.*holiday*,category.eq.holiday)"
      : `(event_name.ilike.*${token}*,category.eq.${token})`);
    url.searchParams.set("event_status", "in.(scheduled,sold_out)");
    url.searchParams.set("order", "start_date.asc.nullslast");
    url.searchParams.set("limit", isChristmas ? "120" : "40");
    const response = await fetchFn(url, { headers: { apikey: config.key, Authorization: `Bearer ${config.key}` }, cache: "no-store" });
    if (!response || !response.ok) return [];
    const rows = await response.json();
    if (!Array.isArray(rows) || !rows.length) return [];
    const activeDay = todayStr || siteTodayStr();
    const cityMetro = city ? resolveSpatialMetro(city, city.name) : null;
    const maxEventDist = Number(taxonomy && taxonomy.radiusMi) > 0 ? Math.min(Number(taxonomy.radiusMi), 45) : 45;
    const live = rows
      .filter((row) => {
        if (eventCalledOff(row)) return false;
        if (row.end_date ? String(row.end_date) < activeDay : (row.start_date && String(row.start_date) < activeDay && !eventIsOpenRun(row))) {
          return false;
        }
        if (city && cityMetro && cityMetro.id && cityMetro.id !== "florida") {
          const rowPt = (finite(row.lat) != null && finite(row.lng) != null) ? { lat: finite(row.lat), lng: finite(row.lng) } : null;
          const rowMetro = resolveSpatialMetro(rowPt, row.city || "");
          if (rowMetro && areDistinctMetros(cityMetro.id, rowMetro.id)) {
            return false;
          }
          if (rowPt) {
            const dist = milesBetween(rowPt.lat, rowPt.lng, city);
            if (dist != null && dist > maxEventDist) return false;
          }
        }
        return true;
      })
      .sort((a, b) => {
        const aOpen = a.start_date && String(a.start_date) <= activeDay ? 0 : 1;
        const bOpen = b.start_date && String(b.start_date) <= activeDay ? 0 : 1;
        if (aOpen !== bOpen) return aOpen - bOpen;
        const aMi = milesBetween(finite(a.lat), finite(a.lng), city) ?? 999;
        const bMi = milesBetween(finite(b.lat), finite(b.lng), city) ?? 999;
        return aMi - bMi;
      });
    const ids = [...new Set(live.map((row) => row.place_id).filter(Boolean))].slice(0, 40);
    let venues = new Map();
    if (ids.length) {
      const placeUrl = new URL("/rest/v1/wf_inventory", config.url);
      placeUrl.searchParams.set("select", "place_id,name,lat,lng,category,primary_type,google_types,tags,signals,locality");
      placeUrl.searchParams.set("place_id", `in.(${ids.join(",")})`);
      const placeResponse = await fetchFn(placeUrl, { headers: { apikey: config.key, Authorization: `Bearer ${config.key}` }, cache: "no-store" });
      if (placeResponse && placeResponse.ok) {
        const placeRows = await placeResponse.json();
        venues = new Map((Array.isArray(placeRows) ? placeRows : []).map((row) => [row.place_id, row]));
      }
    }
    return live.map((row) => {
      const venue = venues.get(row.place_id) || {};
      const signals = venue.signals || {};
      return eventDoc({
        ...row,
        venue_name: venue.name || row.venue,
        venue_lat: venue.lat,
        venue_lng: venue.lng,
        rating: signals.rating,
        reviews: signals.reviews,
        primary_type: venue.primary_type,
        google_types: venue.google_types,
        locality: venue.locality,
      });
    }).filter(Boolean);
  } catch {
    return [];
  }
}

// "free things to do" cards (2026-11-11). Owner rule: strictly honest, never
// a paid museum, zoo, or ticketed attraction under a free search. Inventory
// carries no price for places, so a place qualifies only by a primary type
// that is open to the public at no charge (a beach, a city/county park, a
// trail, a plaza, a playground) and a name that is not a ticketed kind. State
// and national parks charge an entry fee and are not in the list. Events and
// index rows qualify only with explicit evidence (is_free / price_band
// "free"). Guides are excluded. No evidence means no card, never a guess.
export function isFreeDoc(doc) {
  return doc?.experienceProfile
    ? matchesExperienceFacets(doc.experienceProfile, ["free"])
    : isFreeExperience(doc, { kind: doc?.kind });
}

/** The same rule for a place as /api/search returns it (directSearch shape). */
export function isFreeOwnedPlace(place) {
  return isFreeDoc(ownedDoc(place));
}

/**
 * Rank places, events, and guides for one query.
 * Pass `places` / `events` / `guides` to skip the network (tests, and a local
 * fixture file when inventory is not configured).
 */
// Vibe searches ("hidden springs", "family beaches"): one narrow read, then the
// evidence rules in lib/searchVibes.js. Same serving gate as every ranked list
// (rankInventory: operational, not excluded, rated). [] on any failure, so the
// normal pipeline answers instead.
const VIBE_POOL_ROWS = 400;
async function loadVibeRows(vibe, city, env, fetchImpl) {
  const config = supabaseConfig(env);
  const filter = vibeCandidateFilter(vibe);
  if (!config || !city || !filter) return [];
  const radiusM = Math.round((VIBE_RADIUS_MI[vibe.id] || 40) * 1609.344);
  const box = boxForRadius(city.lat, city.lng, radiusM);
  try {
    const url = new URL("/rest/v1/wf_inventory", config.url);
    url.searchParams.set("select", `${LEAN_INVENTORY_FIELDS.replace(",photo_ref", "")},tags,locality,postal_city,editorial,editorial_card`);
    url.searchParams.set("lat", `gte.${box.minLat.toFixed(5)}`);
    url.searchParams.append("lat", `lte.${box.maxLat.toFixed(5)}`);
    url.searchParams.set("lng", `gte.${box.minLng.toFixed(5)}`);
    url.searchParams.append("lng", `lte.${box.maxLng.toFixed(5)}`);
    url.searchParams.set("or", filter);
    url.searchParams.set("excluded", "not.is.true");
    url.searchParams.set("order", "place_id.asc");
    url.searchParams.set("limit", String(VIBE_POOL_ROWS));
    const response = await (fetchImpl || fetch)(url, { headers: { apikey: config.key, Authorization: `Bearer ${config.key}` }, cache: "no-store" });
    if (!response || !response.ok) return [];
    const rows = await response.json();
    if (!Array.isArray(rows)) return [];
    // rankInventory returns place-shaped objects ({ id }), not rows ({ place_id }).
    const served = new Set(rankInventory(rows, city.lat, city.lng, radiusM, VIBE_POOL_ROWS).map((p) => p && (p.id || p.place_id)).filter(Boolean));
    return selectVibeRows(rows.filter((r) => served.has(r.place_id)), vibe, city, { limit: CARD_LIMIT });
  } catch {
    return [];
  }
}

const EXPERIENCE_RADIUS_MI = 25;
const EXPERIENCE_EVENT_FIELDS = "event_id,slug,event_name,short_title,city,state,category,subcategory,tags,audience,minimum_age,lat,lng,place_id,venue,event_status,ticket_status,start_date,end_date,start_time,end_time,timezone,select_nights,schedule_note,verify_note,is_free,price_min,price_max,price_band,admission_offer,hero_image,hero_image_kind,card_hook,source_tier,verification_confidence";
const EXPERIENCE_PLACE_FIELDS = "place_id,name,locality,lat,lng,category,secondary_categories,primary_type,google_types,cuisines,tags,status,excluded,signals,editorial,editorial_card";
const EVENT_STATUSES = new Set(["scheduled", "sold_out"]);

async function experienceRows(config, url, fetchImpl, deadlineAt, range) {
  const left = deadlineAt - Date.now();
  if (left <= 0) throw new Error("Experience catalog deadline exceeded");
  const headers = { apikey: config.key, Authorization: `Bearer ${config.key}`, ...range };
  const response = await fetchImpl(url, { headers, cache: "no-store", signal: AbortSignal.timeout(left) });
  if (!response.ok) throw new Error(`Experience catalog read returned ${response.status}`);
  const rows = await response.json();
  if (!Array.isArray(rows)) throw new Error("Invalid experience catalog rows");
  return rows;
}

function catalogEvent(row) {
  if (!row?.event_id || !row.slug || !row.city || (row.state && row.state !== "FL")) return null;
  if (!row.source_tier || row.source_tier > 4 || !row.verification_confidence || row.verification_confidence === "low" || !row.card_hook) return null;
  if (row.christmas_excluded || !EVENT_STATUSES.has(row.event_status) && row.event_status !== "completed") return null;
  const doc = eventDoc(row);
  return doc ? {
    ...doc, id: `event:${row.event_id}`, cardName: doc.title, line: doc.cardName === doc.title ? "" : doc.cardName,
    approx: doc.approx || row.approxLocation === true,
  } : null;
}

async function findExperienceSeed(similar, config, fetchImpl, deadlineAt) {
  const isEvent = similar.startsWith("event:");
  const id = isEvent ? similar.slice(6) : similar;
  const url = new URL(`/rest/v1/${isEvent ? "wf_events" : "wf_inventory"}`, config.url);
  url.searchParams.set("select", isEvent ? EXPERIENCE_EVENT_FIELDS : EXPERIENCE_PLACE_FIELDS);
  if (isEvent) {
    url.searchParams.set("or", `(event_id.eq.${id},slug.eq.${id})`);
    url.searchParams.set("event_status", "in.(scheduled,sold_out,completed)");
  } else {
    url.searchParams.set("place_id", `eq.${id}`);
  }
  url.searchParams.set("limit", "2");
  const rows = await experienceRows(config, url, fetchImpl, deadlineAt);
  const seed = rows.find((row) => (isEvent ? row.event_id : row.place_id) === id) || rows[0];
  if (isEvent) {
    const row = seed ? mergeChristmasResearch([seed])[0]
      : christmasResearchEventBySlug(id) || christmasResearchEventBySlug(CHRISTMAS_RESEARCH_ALIASES[id]);
    return catalogEvent(row);
  }
  return isServableRow(seed) ? placeDoc(seed) : null;
}

async function readExperienceEvents(config, box, city, today, fetchImpl, deadlineAt) {
  if (city.state && city.state !== "FL") return [];
  const url = new URL("/rest/v1/wf_events", config.url);
  url.searchParams.set("select", EXPERIENCE_EVENT_FIELDS);
  url.searchParams.set("event_status", "in.(scheduled,sold_out)");
  url.searchParams.set("order", "event_id.asc");
  const date = `or(end_date.gte.${today},and(end_date.is.null,start_date.gte.${addIsoDays(today, -EVENT_OPEN_RUN_DAYS)}))`;
  const geo = `and(lat.gte.${box.minLat},lat.lte.${box.maxLat},lng.gte.${box.minLng},lng.lte.${box.maxLng})`;
  const localNames = Object.values(COVERED_CITIES).filter((town) =>
    town.state === "FL" && milesBetween(town.lat, town.lng, city) <= EXPERIENCE_RADIUS_MI
  ).map((town) => `city.ilike.${town.name}`);
  url.searchParams.set("and", `(${date},or(${[geo, ...localNames].join(",")}))`);
  const result = [];
  for (let start = 0; start < 4000; start += OWNED_POOL_PAGE) {
    const rows = await experienceRows(config, url, fetchImpl, deadlineAt, {
      "Range-Unit": "items",
      Range: `${start}-${start + OWNED_POOL_PAGE - 1}`,
    });
    result.push(...rows);
    if (rows.length < OWNED_POOL_PAGE) return result;
  }
  throw new Error("Experience event pool incomplete");
}

/**
 * Resolve the user's local catalog before applying facets or affinity. Filtering
 * after a global top-N loses the exact niche places a chip promises to find.
 */
export async function searchExperienceCatalogCards({
  query = "", near, lat, lng, facets = [], similar,
  env = process.env, fetchImpl, nowMs = Date.now(), places, events, includePlannerHours = false,
} = {}) {
  const response = (status, cards = [], extra = {}) => ({
    status, source: "owned-experience-catalog", query, places: [], cards, ...extra,
  });
  const fixture = readFixture(env);
  const supplied = Array.isArray(places) || Array.isArray(events) || Boolean(fixture);
  const fixturePlaces = supplied ? (places || fixture?.places || []) : null;
  const fixtureEvents = supplied ? (events || fixture?.events || []) : null;
  const config = supabaseConfig(env);
  if (!config && !Array.isArray(fixturePlaces) && !Array.isArray(fixtureEvents)) {
    return response("unavailable", [], { reason: "not_configured" });
  }

  const deadlineAt = Date.now() + 7000;
  const fetchRows = fetchImpl || fetch;
  const today = siteTodayStr(new Date(nowMs));
  const intent = resolveSearchIntent(query, { lat, lng });
  const requestedCity = splitCityQualifier(near || query).city;
  if ((near && !requestedCity) || (!near && !similar && unsupportedLocationIntent(query))) {
    return response("unavailable", [], { reason: "unsupported_location" });
  }
  const latNum = finite(lat);
  const lngNum = finite(lng);
  const hasPoint = latNum != null && lngNum != null && Math.abs(latNum) <= 90 && Math.abs(lngNum) <= 180;
  const onlyEvents = !similar && /\bevents?\b/i.test(intent.text);
  let seed = null;
  if (similar) {
    if (!supplied) {
      seed = await findExperienceSeed(similar, config, fetchRows, deadlineAt);
    } else if (similar.startsWith("event:")) {
      const id = similar.slice(6);
      seed = catalogEvent((fixtureEvents || []).find((row) => row.event_id === id || row.slug === id));
    } else {
      const row = (fixturePlaces || []).find((item) => (item.place_id || item.id) === similar);
      seed = isServableRow(row) ? placeDoc(row) : null;
    }
    if (!seed) return response("empty", [], { reason: "experience_not_found" });
  }
  const seedCity = seed?.city_slug ? COVERED_CITIES[seed.city_slug] : null;
  const seedPoint = seed?.lat != null && seed?.lng != null ? { lat: seed.lat, lng: seed.lng } : seedCity;
  const seedTitleQuery = seed && foldWord(query) === foldWord(seed.title);
  const constraints = seedTitleQuery ? {} : (intent.constraints || {});
  const namedCity = seedTitleQuery && !near ? null : requestedCity;
  const center = namedCity || seedPoint || (hasPoint ? { lat: latNum, lng: lngNum } : intent.city);
  const market = center && bucketMetro(center.lat, center.lng);
  if (!market || market === "global") {
    return response("unavailable", [], { reason: "unsupported_location" });
  }
  const city = { ...resolveSearchIntent("", center).city, ...(seedCity || {}), ...center };
  const cityMetro = resolveSpatialMetro(city, city.name);
  const box = boxForRadius(city.lat, city.lng, EXPERIENCE_RADIUS_MI * 1609.344);
  const catalogFetch = fetchImpl ? (url, options, timeout) => fetchImpl(url, { ...options, signal: AbortSignal.timeout(timeout) }) : fetchDeadline;
  const [placeRows, eventRows] = await Promise.all([
    onlyEvents ? [] : (fixturePlaces || readOwnedCategory(config, null, box, {
      fields: EXPERIENCE_PLACE_FIELDS, fetchImpl: catalogFetch, deadlineAt, maxRows: 12000,
    }).then((read) => {
      if (read.truncated) throw new Error("Experience place pool incomplete");
      return read.rows;
    })),
    fixtureEvents || readExperienceEvents(config, box, city, today, fetchRows, deadlineAt),
  ]);
  const dbEventIds = new Set(eventRows.map((row) => row.event_id));
  const scopedEventRows = !supplied && city.state === "FL"
    ? mergeChristmasResearch(eventRows).filter((row) => dbEventIds.has(row.event_id) || !isDbClaimedResearchId(row.event_id))
    : eventRows;
  const candidates = [
    ...placeRows.filter(isServableRow).map(placeDoc),
    ...scopedEventRows.filter((row) => EVENT_STATUSES.has(row.event_status) && !eventCalledOff(row)).map(catalogEvent),
  ];
  const ranked = [];
  const seen = new Set();
  const activeToday = constraints.openNow === true || ["now", "tonight", "today"].includes(constraints.when);
  const dateQuery = constraints.when === "weekend" && !/\b(?:this|next) weekend\b/i.test(query) ? "this weekend" : query;
  const requestedDays = seedTitleQuery || activeToday ? [] : parsePlannerDates(dateQuery, today, { holidays: false }).days || [];
  for (const doc of candidates) {
    if (!doc || doc.id === seed?.id || seen.has(doc.id)) continue;
    const town = doc.city_slug ? COVERED_CITIES[doc.city_slug] : null;
    const point = doc.lat != null && doc.lng != null ? { lat: doc.lat, lng: doc.lng } : town;
    if (!point || milesBetween(point.lat, point.lng, city) > EXPERIENCE_RADIUS_MI) continue;
    const metro = resolveSpatialMetro(point, town?.name || doc.address);
    if (areDistinctMetros(cityMetro?.id, metro?.id)) continue;
    if (!matchesExperienceFacets(doc.experienceProfile, facets)) continue;
    if (doc.kind === "event") {
      const seasonalEnd = doc.seasonUndated || doc.closingUnannounced ? CHRISTMAS_SEASON_END : null;
      if (!doc.startDate && !seasonalEnd) continue;
      const end = doc.endDate || seasonalEnd || (eventIsOpenRun({ start_date: doc.startDate, schedule_note: doc.scheduleNote, verify_note: doc.verifyNote })
        ? addIsoDays(doc.startDate, EVENT_OPEN_RUN_DAYS) : doc.startDate);
      if (end < today || (activeToday && !eventActiveOnDay(doc, today, { nowMs }))) continue;
      if (requestedDays.length && !requestedDays.some((day) => day >= today && eventActiveOnDay(doc, day) === true)) continue;
    }
    if (!evaluateMomentSemanticEligibility(doc, { intentId: seedTitleQuery ? null : intent.id, constraints, nowMs, checkRealTimeOpen: constraints.openNow === true }).eligible) continue;
    const affinity = seed ? similarExperienceScore(seed.experienceProfile, doc.experienceProfile) : 0;
    if (seed && affinity <= 0) continue;
    const card = toCard(doc, city, { nowMs, includePlannerHours });
    if (!card) continue;
    seen.add(doc.id);
    const rank = cardRankScore(doc, { city, query: seed ? "" : intent.text });
    ranked.push({ card, doc, affinity, rank, distance: milesBetween(point.lat, point.lng, city) });
  }
  ranked.sort((a, b) => b.affinity - a.affinity || b.rank - a.rank || a.distance - b.distance || a.card.id.localeCompare(b.card.id));
  const physicalPlaces = makePhysicalPlaceIdentity(seed?.kind === "place" ? seed : null);
  const cards = ranked.filter(({ doc }) => !seed || doc.kind !== "place" || physicalPlaces.keep(doc))
    .slice(0, CARD_LIMIT).map(({ card }) => card);
  return response(cards.length ? "ok" : "empty", cards, { city: city.name, constraints });
}

export async function searchResultCards({
  query,
  lat,
  lng,
  places,
  events,
  guides,
  ownedPlaces,
  filters,
  env,
  fetchImpl,
  today,
  nowMs,
  includeTrace = false,
  includePlannerHours = false,
} = {}) {
  const effectiveNowMs = Number.isFinite(nowMs) ? nowMs : Date.now();
  const effectiveToday = today || siteTodayStr(new Date(effectiveNowMs));
  const intent = resolveSearchIntent(query, { lat, lng });
  const constraints = intent.constraints || {};
  const baseTaxonomy = taxonomyForQuery(intent.id);
  let taxonomy = baseTaxonomy;
  const isEveningThingsToDo = intent.id === "things-to-do" &&
    (constraints.when === "tonight" || constraints.lateNight === true || (Number.isFinite(constraints.afterHour) && constraints.afterHour >= 18)) &&
    !constraints.venueFocus &&
    constraints.outdoor !== true &&
    constraints.lowWalking !== true &&
    intent.free !== true;

  if (constraints.venueFocus === "museum") {
    taxonomy = { ...baseTaxonomy, categories: ["attractions"], subs: ["attractions:museums"], allowGeneral: [], keywords: ["museum"], also: [] };
  } else if (constraints.outdoor === true && intent.id === "things-to-do") {
    taxonomy = { ...baseTaxonomy, categories: ["attractions"], subs: ["attractions:outdoors", "attractions:beaches", "attractions:tours"], allowGeneral: ["attractions"] };
  } else if (constraints.lowWalking === true && intent.id === "things-to-do") {
    taxonomy = { ...baseTaxonomy, categories: ["attractions", "food"], subs: [], allowGeneral: ["attractions", "food"], also: [["attractions", "museums"], ["attractions", "tours"], ["attractions", "arts"], ["food", "dinner"]] };
  } else if (intent.id === "rainy" && constraints.ageGroup === "toddlers") {
    taxonomy = { ...baseTaxonomy, categories: ["family", "attractions"], allowGeneral: ["family"], subs: [["family", "kids"], ["family", "animals"], ["attractions", "indoor"], ["attractions", "museums"]] };
  } else if (isEveningThingsToDo) {
    const eveningCategories = ["attractions", "nightlife"];
    const eveningAllow = ["attractions", "nightlife"];
    if (constraints.excludeFood !== true) {
      eveningCategories.push("food");
      eveningAllow.push("food");
    }
    taxonomy = { ...baseTaxonomy, categories: eveningCategories, allowGeneral: eveningAllow };
  }
  const city = intent.city;
  // A vibe search answers from the vibe's own evidence and returns early. No
  // rows (nothing within reach, or the read failed) falls through to the
  // normal pipeline below, so a vibe search is never worse than before.
  const vibe = detectSearchVibe(intent.text);
  if (vibe && city && !Array.isArray(places) && !readFixture(env)) {
    const vibeRows = await loadVibeRows(vibe, city, env, fetchImpl);
    const vibeCards = [];
    for (const row of vibeRows) {
      const card = toCard(placeDoc(row), city, { nowMs: effectiveNowMs, includePlannerHours });
      if (card && !vibeCards.some((c) => c.id === card.id)) vibeCards.push(card);
    }
    if (vibeCards.length) {
      return { cards: vibeCards.slice(0, CARD_LIMIT), city, taxonomy: { mode: "vibe", vibe: vibe.id }, recognized: true, constraints, vibe: vibe.id };
    }
  }
  const rankQuery = intent.recognized && intent.phrase ? intent.phrase : (intent.text || query);
  const fixture = Array.isArray(places) || Array.isArray(events) ? null : readFixture(env);
  const placeRows = Array.isArray(places)
    ? places.map(placeDoc).filter(Boolean)
    : (fixture && Array.isArray(fixture.places) ? fixture.places.map(placeDoc).filter(Boolean) : await loadInventory(taxonomy, city, env));
  const owned = (ownedPlaces || []).map(ownedDoc).filter(Boolean);
  const canReadTextInventory = !Array.isArray(places) && !(fixture && Array.isArray(fixture.places)) && taxonomy.mode !== "category";
  const textPool = canReadTextInventory && (!intent.recognized || intent.id === "christmas")
    ? await loadTextInventory(intent.id === "christmas" ? "christmas" : intent.text, city, env, fetchImpl, { rawQuery: query })
    : [];
  // Category phrases read places. Events join text queries (halloween, christmas, a
  // name). A fixture file is the stand-in for both sources and follows the
  // same split, so a halloween venue does not also fill "things to do".
  const eventRows = Array.isArray(events)
    ? events.map(eventDoc).filter(Boolean)
    : (fixture && Array.isArray(fixture.events) && taxonomy.mode !== "category"
      ? fixture.events.map(eventDoc).filter(Boolean)
      : await loadEvents(rankQuery, taxonomy, env, fetchImpl, { city, intentId: intent.id, todayStr: effectiveToday }));
  const guideRows = Array.isArray(guides) ? guides : guideRecords(effectiveToday);
  const indexed = Array.isArray(guides) && Array.isArray(events)
    ? []
    : (await searchIndexDocuments(rankQuery, { env, fetchImpl })).map(indexDoc).filter(Boolean);
  const allDocs = [...placeRows, ...owned, ...textPool, ...eventRows, ...guideRows].filter(Boolean);
  const needsActiveToday = constraints.openNow === true || constraints.when === "now" || constraints.when === "tonight" || constraints.when === "today";
  const isCheap = constraints.budget === "cheap";
  const queryTruth = extractQueryConstraints(query, { cityName: city && city.name });
  const activeRadiusCap = Number(taxonomy && taxonomy.radiusMi) > 0 ? Math.min(Number(taxonomy.radiusMi), 45) : 45;
  const rejectedItems = [];
  const semanticAdjustments = new Map();

  function isExactVenueSearch(q, d) {
    if (!q || typeof q !== "string" || !d) return false;
    const qClean = foldWord(q);
    if (!qClean || qClean.length < 3) return false;
    if (qClean === "christmas" || qClean === "christmas tonight" || qClean === "halloween" || qClean === "tacos" || qClean === "pizza" || qClean === "coffee") return false;
    const dTitle = foldWord(d.title || d.name || d.cardName || "");
    if (!dTitle) return false;
    return dTitle === qClean || singularQuery(dTitle) === singularQuery(qClean);
  }

  const passesConstraints = (doc) => {
    const reasons = [];
    if (intent.free && !isFreeDoc(doc)) reasons.push("not_verified_free");
    if (needsActiveToday && doc.kind === "event" && eventActiveOnDay(doc, effectiveToday, { nowMs: effectiveNowMs }) !== true) reasons.push("event_not_active_today");
    if (city) {
      const dist = milesBetween(finite(doc.lat), finite(doc.lng), city);
      const isEventOrActive = needsActiveToday || doc.kind === "event" || intent.id === "christmas";
      if (isEventOrActive && dist != null && dist > activeRadiusCap) {
        reasons.push("outside_active_radius");
      }
      const cityMetro = resolveSpatialMetro(city, city.name);
      const docPt = finite(doc.lat) != null && finite(doc.lng) != null ? { lat: finite(doc.lat), lng: finite(doc.lng) } : null;
      const docCity = doc.city_slug && COVERED_CITIES[doc.city_slug] ? COVERED_CITIES[doc.city_slug] : null;
      const docMetro = resolveSpatialMetro(docPt || docCity, doc.address || (docCity && docCity.name) || "");
      if (cityMetro && docMetro && areDistinctMetros(cityMetro.id, docMetro.id)) {
        if (!isExactVenueSearch(query, doc)) {
          reasons.push("metro_mismatch");
        }
      }
    }
    if (isCheap && doc.kind === "place" && doc.priceNum != null && doc.priceNum >= 3) reasons.push("above_cheap_budget");
    if (queryTruth.budget.maxDollars != null && doc.kind === "place" && !isExactVenueSearch(query, doc)) {
      if (evaluateBudgetConstraint(doc, queryTruth.budget) === "over_budget") {
        reasons.push("over_budget");
      }
    }
    if (queryTruth.weekday && doc.kind === "place" && !isExactVenueSearch(query, doc)) {
      if (checkWeekdayOpen(doc.ownedHours, queryTruth.weekday) === "closed") {
        reasons.push("closed_on_requested_day");
      }
    }

    // Toddler constraints (Bug A2 & A3)
    if (constraints.ageGroup === "toddlers" && doc.kind === "place") {
      if (!isExplicitChildOrScienceVenue(doc)) {
        const pType = String(doc.primaryType || doc.primary_type || "").toLowerCase();
        const allTypes = Array.isArray(doc.types)
          ? doc.types.map((t) => String(t).toLowerCase())
          : (Array.isArray(doc.google_types) ? doc.google_types.map((t) => String(t).toLowerCase()) : []);
        const typesList = [pType, ...allTypes];
        const docName = `${doc.title || ""} ${doc.name || ""} ${doc.cardName || ""}`.toLowerCase();
        if (typesList.some((t) => ADULT_OR_OLDER_VENUE_TYPES.has(t)) || ADULT_OR_OLDER_NAME_PATTERN.test(docName)) {
          reasons.push("not_toddler_friendly");
        }
      }
    }

    // Guide constraint consistency checks (Case E)
    if (doc.kind === "guide") {
      if (constraints.venueFocus === "museum") {
        reasons.push("not_a_museum");
      }
      const guideText = `${doc.id} ${doc.title} ${(doc.keywords || []).join(" ")}`.toLowerCase();
      if (constraints.outdoor === true && /\b(rainy|indoor)\b/i.test(guideText)) {
        reasons.push("indoor_guide_on_outdoor_query");
      }
      if (constraints.indoor === true && /\b(outdoor|outdoors|beach|beaches|hiking|hike|kayak|paddleboard|kayaking)\b/i.test(guideText)) {
        reasons.push("outdoor_guide_on_indoor_query");
      }
      if (constraints.excludeThemeParks === true && /\b(theme\s*park|theme\s*parks|disney|universal|seaworld|busch\s*gardens|legoland)\b/i.test(guideText)) {
        reasons.push("theme_park_guide_on_excluded_query");
      }
      if (constraints.excludeFood === true && /\b(food|restaurant|dining|eat|dinner|brunch|breakfast|lunch|cafes?|bakeries|bakery|barbecue|bbq|tacos?|pizza|sushi)\b/i.test(guideText)) {
        reasons.push("food_guide_on_excluded_query");
      }
    }

    // Outdoor places on indoor query (Bug A3)
    if (constraints.indoor === true && doc.kind === "place") {
      const pType = String(doc.primaryType || doc.primary_type || "").toLowerCase();
      const allTypes = Array.isArray(doc.types)
        ? doc.types.map((t) => String(t).toLowerCase())
        : (Array.isArray(doc.google_types) ? doc.google_types.map((t) => String(t).toLowerCase()) : []);
      const typesList = [pType, ...allTypes];
      const docName = `${doc.title || ""} ${doc.name || ""} ${doc.cardName || ""}`.toLowerCase();
      if (typesList.some((t) => OUTDOOR_VENUE_TYPES.has(t)) || OUTDOOR_NAME_PATTERN.test(docName)) {
        reasons.push("outdoor_venue_on_indoor_query");
      }
    }

    // Low walking constraints (Leak C)
    if (constraints.lowWalking === true && doc.kind === "place") {
      const pType = String(doc.primaryType || doc.primary_type || "").toLowerCase();
      const allTypes = Array.isArray(doc.types)
        ? doc.types.map((t) => String(t).toLowerCase())
        : (Array.isArray(doc.google_types) ? doc.google_types.map((t) => String(t).toLowerCase()) : []);
      const typesList = [pType, ...allTypes];
      const docName = `${doc.title || ""} ${doc.name || ""} ${doc.cardName || ""}`.toLowerCase();
      if (typesList.some((t) => LOW_WALKING_EXCLUDE_TYPES.has(t)) || LOW_WALKING_NAME_PATTERN.test(docName)) {
        reasons.push("active_standing_venue_on_low_walking_query");
      }
    }

    // Evening / late-night constraints (Leak 2)
    const isEveningQuery = constraints.when === "tonight" || constraints.lateNight === true || (Number.isFinite(constraints.afterHour) && constraints.afterHour >= 18);
    if (isEveningQuery && doc.kind === "place") {
      if (isDaytimeInstitution(doc) && (!doc.ownedHours || !isUsableOwnedHours(doc.ownedHours, effectiveNowMs))) {
        reasons.push("unverified_late_hours_for_daytime_venue");
      }
      if (doc.ownedHours && isUsableOwnedHours(doc.ownedHours, effectiveNowMs)) {
        const reqHr = Number.isFinite(constraints.afterHour)
          ? Math.max(constraints.afterHour, constraints.lateNight ? 21.5 : constraints.afterHour)
          : (constraints.lateNight ? 21.5 : 18.5);
        const chk = checkOpenAfterHour(doc.ownedHours, reqHr, { nowMs: effectiveNowMs });
        if (chk.state === "closes_too_early" || chk.state === "closed_that_day") {
          reasons.push("closes_before_requested_hour");
        }
        if (Array.isArray(doc.ownedHours.specialHours)) {
          const isHolidayClosed = doc.ownedHours.specialHours.some((sh) => sh && sh.date === effectiveToday && sh.closed === true);
          if (isHolidayClosed) {
            reasons.push("closed_for_holiday");
          }
        }
      }
    }

    // Seasonal / Holiday research cross-reference (Case D & Leak 3)
    const isHolidayOuting = intent.id === "christmas" || constraints.seasonal === "christmas";
    const docIsHoliday = doc.category === "holiday" || doc.nav?.category === "holiday" || (Array.isArray(doc.tags) && doc.tags.includes("christmas"));
    const xResearch = (isHolidayOuting || docIsHoliday) ? matchChristmasResearch(doc) : null;
    const isEveningOuting = isEveningQuery;
    if (isHolidayOuting && needsActiveToday && doc.kind === "place") {
      let isVerifiedActive = false;
      if (xResearch && xResearch.state === "confirmed_dated" && xResearch.start_date && xResearch.start_date <= effectiveToday && (!xResearch.end_date || xResearch.end_date >= effectiveToday)) {
        isVerifiedActive = true;
      } else if (isUsableOwnedHours(doc.ownedHours, effectiveNowMs)) {
        const isShop = (xResearch && (/\bit is a shop\b/i.test(xResearch.price || "") || /\bit is a shop\b/i.test(xResearch.notes || "")))
          || doc.primaryType === "store"
          || (Array.isArray(doc.types) && (doc.types.includes("store") || doc.types.includes("shopping_mall")));
        if (!isShop) {
          if (isEveningOuting) {
            const chk = checkOpenAfterHour(doc.ownedHours, 18.5, { nowMs: effectiveNowMs });
            if (chk.state === "confirmed_late") {
              isVerifiedActive = true;
            }
          } else {
            const st = evaluateOwnedHoursStatus(doc.ownedHours, effectiveNowMs);
            if (st.open === true) {
              isVerifiedActive = true;
            }
          }
        }
      }
      if (!isVerifiedActive) {
        reasons.push("seasonal_not_active_today");
      }
    } else if (xResearch) {
      if (needsActiveToday) {
        if (doc.kind === "place" || !doc.startDate) {
          if (xResearch.state === "recurring_unconfirmed") {
            reasons.push("seasonal_not_active_today");
          } else if ((xResearch.start_date && xResearch.start_date > effectiveToday) || (xResearch.end_date && xResearch.end_date < effectiveToday) || (!xResearch.start_date && !xResearch.end_date)) {
            reasons.push("seasonal_not_active_today");
          }
        }
      }
    }

    if (xResearch && isEveningOuting) {
      if (closesBeforeEvening(xResearch.times) || closesBeforeEvening(doc.scheduleNote)) {
        reasons.push("closes_before_evening_tonight");
      }
      if (/\bit is a shop\b/i.test(xResearch.price || "") || /\bit is a shop\b/i.test(xResearch.notes || "")) {
        if (constraints.excludeShopping === true || isHolidayOuting) {
          reasons.push("closes_before_evening_tonight");
        }
      }
    }

    // Real-time open & visit duration (Case C)
    if (constraints.openNow === true && doc.kind === "place" && isUsableOwnedHours(doc.ownedHours, effectiveNowMs)) {
      const st = evaluateOwnedHoursStatus(doc.ownedHours, effectiveNowMs);
      if (st.open === false) {
        reasons.push("closed_right_now_by_owned_hours");
      } else {
        if (st.specialHoursUncertainty === false && Array.isArray(doc.ownedHours.specialHours)) {
          const isHolidayClosed = doc.ownedHours.specialHours.some((sh) => sh && sh.date === effectiveToday && sh.closed === true);
          if (isHolidayClosed) {
            reasons.push("closed_for_holiday");
          }
        }
        if (Number.isFinite(constraints.durationMaxMin) && st.nextTransition?.inMinutes != null && st.nextTransition.inMinutes < constraints.durationMaxMin) {
          reasons.push("closing_before_requested_duration");
        }
      }
    }

    if (reasons.length) {
      if (includeTrace) rejectedItems.push({ id: doc.id, title: doc.title, kind: doc.kind, reasons });
      return false;
    }
    const sem = evaluateMomentSemanticEligibility(doc, {
      intentId: intent.id,
      constraints,
      nowMs: effectiveNowMs,
      checkRealTimeOpen: constraints.openNow === true,
    });
    if (!sem.eligible) {
      if (includeTrace) rejectedItems.push({ id: doc.id, title: doc.title, kind: doc.kind, reasons: sem.hardRejectReasons });
      return false;
    }
    semanticAdjustments.set(doc, sem);
    return true;
  };
  const docs = allDocs.filter(passesConstraints);
  const seenHref = new Set(docs.map((doc) => doc.href).filter(Boolean));
  for (const doc of indexed) {
    if (!passesConstraints(doc)) continue;
    if (!doc.href || seenHref.has(doc.href)) continue;
    seenHref.add(doc.href);
    docs.push(doc);
  }
  const hasKnownAffordable = isCheap && docs.some((doc) => (doc.kind === "place" && doc.priceNum != null && doc.priceNum <= 2) || isFreeDoc(doc));
  const budgetDocs = hasKnownAffordable
    ? [
      ...docs.filter((doc) => (doc.kind === "place" && doc.priceNum != null && doc.priceNum <= 2) || isFreeDoc(doc)),
      ...docs.filter((doc) => !((doc.kind === "place" && doc.priceNum != null && doc.priceNum <= 2) || isFreeDoc(doc))),
    ]
    : docs;
  // A food word ("tacos") is answered by food places near the city, nearest
  // band first. Anything else, or nothing nearby, keeps the general ranking.
  const foodTerms = taxonomy.mode !== "category" && !intent.recognized ? foodTermsFor(intent.text) : null;
  // 2026-10-24: on production the Claude understand step adds
  // filters.keywords (["tacos"]), and applySearchFilters keeps only docs whose
  // text literally contains that word. That dropped Pepe's Cantina (mexican,
  // 2.2 mi) and even "Taco Bell" ("taco" is not "tacos"), so live St. Pete
  // "tacos" started at 10.7 mi while the same code without that filter led
  // with 2.2 mi. For a food word the food terms (names + cuisines, whole
  // words) already decide what matches, so the literal keyword list is
  // dropped; category / price / kid filters still apply.
  const cardFilters = foodTerms && filters && Array.isArray(filters.keywords) ? { ...filters, keywords: null } : filters;
  const filtered = applySearchFilters(budgetDocs, cardFilters);
  const foodRanked = foodTerms ? rankFoodWordDocs(filtered.docs, foodTerms, city) : [];
  const hasMomentConstraints = Boolean(
    constraints.when ||
    constraints.openNow ||
    constraints.afterHour != null ||
    constraints.lateNight ||
    constraints.beforeSunset ||
    constraints.lowWalking ||
    constraints.quiet ||
    constraints.durationMaxMin != null ||
    constraints.ageGroup ||
    constraints.excludeFood ||
    constraints.excludeShopping ||
    constraints.budget
  );
  let baseRanked = foodRanked.length ? foodRanked : rankSearchCards(filtered.docs, {
    query: rankQuery,
    city,
    taxonomy,
    semanticAdjustments,
    constraints,
    hasMomentConstraints,
    nowMs: effectiveNowMs,
  });
  let scoringQuery = rankQuery;
  // A full sentence can miss every name even when it describes one clear
  // local food topic. Try that topic only after the usual search comes up empty.
  if (!baseRanked.length && city && city.source !== "home" && !intent.recognized && !vibe && !owned.some((doc) => isExactVenueSearch(query, doc))) {
    const topic = conversationalFoodTopic(intent.text, constraints);
    if (topic) {
      const nearby = canReadTextInventory
        ? await loadTextInventory(topic.query, city, env, fetchImpl, { food: topic.food, signal: AbortSignal.timeout(750) })
        : [];
      allDocs.push(...nearby);
      docs.push(...nearby.filter(passesConstraints));
      const localFood = topic.query === "coffee"
        ? docs.filter((doc) => doc.kind === "place" && morningDisplayIdentity({ name: doc.title, primaryType: doc.primaryType, types: doc.types }) === "cafe")
        : docs;
      baseRanked = rankFoodWordDocs(localFood, topic.food, city);
      scoringQuery = topic.query;
    }
  }
  // Compound natural-language dining/activity queries ("historic romantic
  // dinner in Tampa under $100 Friday") include constraint words like "under",
  // "100", and "Friday" that never appear verbatim in venue titles. When the
  // literal text matcher returns nothing, evaluate eligible docs deterministically
  // with fail-closed constraint partitioning (never backfilling rejected rows).
  if (!baseRanked.length && queryTruth.hasCompoundConstraints && queryTruth.meal && !intent.recognized && !vibe) {
    const mealDocs = filtered.docs.filter((doc) => doc && doc.kind === "place" && (!doc.nav || doc.nav.category === "food"));
    const part = partitionCandidatesByConstraints(mealDocs, queryTruth, {
      exactVenueMatch: (doc) => isExactVenueSearch(query, doc),
    });
    const byQuality = (a, b) => (Number(b.rating) || 0) - (Number(a.rating) || 0) || (Number(b.reviews) || 0) - (Number(a.reviews) || 0);
    baseRanked = [...[...part.eligible].sort(byQuality), ...[...part.needsConfirmation].sort(byQuality)];
  }
  const affordableRanked = hasKnownAffordable
    ? [
      ...baseRanked.filter((doc) => (doc.kind === "place" && doc.priceNum != null && doc.priceNum <= 2) || isFreeDoc(doc)),
      ...baseRanked.filter((doc) => !((doc.kind === "place" && doc.priceNum != null && doc.priceNum <= 2) || isFreeDoc(doc))),
    ]
    : baseRanked;
  const ranked = prioritizeExplicitCityDocs(affordableRanked, city, {
    isExactVenue: (doc) => isExactVenueSearch(query, doc),
  });
  const seen = new Set();
  const cards = [];
  const guideHits = taxonomy.mode === "category" ? [] : guideRows.filter((guide) => searchScore(guide, rankQuery, city) > 0);
  for (const doc of ranked) {
    const card = toCard(doc, city, { nowMs: effectiveNowMs, includePlannerHours });
    if (!card || seen.has(card.id)) continue;
    if (!card.line) {
      const guide = guideHits.find((row) => Array.isArray(row.placeIds) && row.placeIds.includes(card.id));
      if (guide) card.line = guide.title;
    }
    seen.add(card.id);
    cards.push(card);
    if (cards.length >= CARD_LIMIT) break;
  }
  const out = { cards, city, taxonomy, recognized: intent.recognized === true, constraints };
  if (includeTrace) {
    const rankedDetails = ranked.slice(0, 16).map((doc) => {
      const sem = semanticAdjustments.get(doc) || {};
      const baseScore = cardRankScore(doc, { query: scoringQuery, city, taxonomy });
      const delta = (Number(sem.boostPoints) || 0) - (Number(sem.confidencePenalty) || 0);
      return {
        id: doc.id,
        title: doc.title,
        kind: doc.kind,
        baseScore,
        totalScore: baseScore > 0 ? Math.max(1, baseScore + delta) : 0,
        boostPoints: sem.boostPoints || 0,
        confidencePenalty: sem.confidencePenalty || 0,
        summaryConfidence: sem.summaryConfidence || "unknown",
        boostReasons: sem.boostReasons || [],
        hoursState: sem.hoursCheck ? (sem.hoursCheck.state || sem.hoursCheck.semanticState || "checked") : (doc.ownedHours ? "available" : "unknown"),
      };
    });
    out._trace = buildSearchDecisionTrace({
      intent,
      taxonomy,
      rawCandidateCount: allDocs.length + indexed.length,
      eligibleCount: docs.length,
      rejectedItems,
      rankedDetails,
      finalCards: cards,
    });
  }
  return out;
}

export { classifyPlace, classifyEvent, classifyGuide, coverageOf } from "./searchTaxonomy.js";
