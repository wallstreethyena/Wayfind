// lib/searchTruth.js — pure, deterministic, zero-I/O, Safari-15-safe search
// relevance and constraint truth helpers (no LLM calls, no network).
//
// Owns:
//   1. Explicit-city locality classification & ordering ("coffee in Orlando"
//      prioritizes exact Orlando postalCity/locality matches over outer-metro
//      suburbs such as St. Cloud, and labels outer suburbs honestly).
//   2. Compound query constraint extraction & fail-closed candidate partitioning
//      ("historic romantic dinner in Tampa under $100 Friday" — never fabricates
//      unknown prices or hours; separates unverified rows into needsConfirmation;
//      never silently backfills on zero strict matches; preserves #3882 refusal
//      and allergy safety hooks).
//   3. Deterministic empty vs unavailable search recovery classification so
//      nonsense/empty misses never show "Try again" or unrelated nearby tours.

import { COVERED_CITIES, CITY_ALIASES } from "./landingCities.js";
import { EVERGREEN_CITIES } from "./evergreenCities.js";
import { cityForms, townTable, townText } from "./landingTown.js";
import { resolveSpatialMetro } from "./mapLocationTruth.js";

function areDistinctMetros(m1, m2) {
  if (!m1 || !m2 || m1 === m2 || m1 === "florida" || m2 === "florida") return false;
  if ((m1 === "tampa" && m2 === "sarasota") || (m1 === "sarasota" && m2 === "tampa")) return false;
  return true;
}

const UNIT_OR_BOX_RX = /^(?:suite|ste\.?|apt\.?|apartment|unit|bldg\.?|building|floor|flr\.?|rm\.?|room|p\.?\s*o\.?\s*box|box|lot|#)\b/i;
const COUNTRY_RX = /^(?:usa|us|u\.s\.|u\.s\.a\.|united states(?: of america)?|america)$/i;
const STATE_ZIP_RX = /^[A-Z]{2}(?:\s+\d{5}(?:-\d{4})?)?$/;
const FULL_STATE_RX = /^(?:florida|hawaii|georgia|alabama|south carolina|north carolina|texas|california|new york)(?:\s+\d{5}(?:-\d{4})?)?$/i;

export const WEEKDAYS = Object.freeze([
  "sunday", "monday", "tuesday", "wednesday", "thursday", "friday", "saturday",
]);

const WEEKDAY_TOKEN_MAP = Object.freeze({
  sun: "sunday", sunday: "sunday",
  mon: "monday", monday: "monday",
  tue: "tuesday", tues: "tuesday", tuesday: "tuesday",
  wed: "wednesday", weds: "wednesday", wednesday: "wednesday",
  thu: "thursday", thur: "thursday", thurs: "thursday", thursday: "thursday",
  fri: "friday", friday: "friday",
  sat: "saturday", saturday: "saturday",
});

const ATTRIBUTE_PATTERNS = Object.freeze([
  { id: "historic", rx: /\bhistoric(?:al)?\b/i, evidenceRx: /\b(?:historic(?:al)?|heritage|19\d\d|18\d\d|ybor|old town|century|landmark|classic)\b/i },
  { id: "romantic", rx: /\b(?:romantic|date\s+night|intimate|anniversary)\b/i, evidenceRx: /\b(?:romantic|date\s+night|intimate|candlelit|courtyard|wine\s+bar|bistro|upscale|cozy)\b/i },
  { id: "waterfront", rx: /\b(?:waterfront|on\s+the\s+water|water\s+view|bayfront|beachfront|riverfront)\b/i, evidenceRx: /\b(?:waterfront|water\s+view|bayfront|beachfront|riverfront|marina|dockside|harbor|pier)\b/i },
  { id: "rooftop", rx: /\brooftop\b/i, evidenceRx: /\brooftop\b/i },
  { id: "outdoor", rx: /\b(?:outdoor|patio|al\s+fresco|open[\s-]air)\b/i, evidenceRx: /\b(?:outdoor|patio|courtyard|garden|terrace|al\s+fresco|open[\s-]air)\b/i },
  { id: "quiet", rx: /\b(?:quiet|calm|peaceful|relaxed)\b/i, evidenceRx: /\b(?:quiet|calm|peaceful|relaxed|cozy|intimate)\b/i },
  { id: "live-music", rx: /\blive\s+music\b/i, evidenceRx: /\b(?:live\s+music|jazz|acoustic|band|stage)\b/i },
]);

const DINNER_EXCLUDE_PRIMARY = new Set([
  "coffee_shop", "cafe", "bakery", "ice_cream_shop", "donut_shop", "dessert_shop",
  "juice_shop", "tea_house", "park", "museum", "shopping_mall", "store",
]);

function isStateSlot(seg) {
  const s = String(seg || "").trim();
  if (!s) return false;
  return STATE_ZIP_RX.test(s) || FULL_STATE_RX.test(s);
}

/**
 * Extracts the postal city token from a formatted street address such as
 * "1012 New York Ave, St. Cloud, FL 34769" -> "St. Cloud".
 * Returns "" when no structured city segment is present.
 */
export function extractAddressCity(address) {
  if (typeof address !== "string" || !address.includes(",")) return "";
  const parts = address.split(",").map((p) => p.trim()).filter(Boolean);
  while (parts.length > 0 && COUNTRY_RX.test(parts[parts.length - 1])) parts.pop();
  if (parts.length < 2) return "";
  const last = parts[parts.length - 1];
  const idx = isStateSlot(last) ? parts.length - 2 : parts.length - 1;
  if (idx < 0) return "";
  const candidate = parts[idx].replace(/\s+\d{5}(?:-\d{4})?$/, "").trim();
  if (!candidate || UNIT_OR_BOX_RX.test(candidate) || /^\d/.test(candidate)) return "";
  return candidate;
}

function docDeclaredCity(doc) {
  if (!doc || typeof doc !== "object") return "";
  const direct = String(doc.postalCity || doc.postal_city || "").trim();
  if (direct) return direct;
  const fromFormatted = extractAddressCity(doc.formattedAddress || "");
  if (fromFormatted) return fromFormatted;
  const fromAddress = extractAddressCity(doc.address || "");
  if (fromAddress) return fromAddress;
  const loc = String(doc.locality || "").trim();
  if (loc && !UNIT_OR_BOX_RX.test(loc) && !/^\d/.test(loc)) return loc;
  return "";
}

/**
 * Classifies whether a candidate doc belongs to the explicitly requested city
 * ("exact"), an outer suburb / different municipality ("outer_suburb"), or has
 * no declared locality ("unknown").
 */
export function classifyCityLocalityMatch(doc, city) {
  if (!doc || !city) return { scope: "unknown", cityLabel: "" };
  const ownForms = cityForms(city);
  const ownNorm = townText(city.name);
  if (!ownNorm) return { scope: "unknown", cityLabel: "" };

  const declared = docDeclaredCity(doc);
  if (declared) {
    const norm = townText(declared);
    if (norm && (norm === ownNorm || ownForms.includes(norm))) {
      return { scope: "exact", cityLabel: declared };
    }
    if (norm) {
      return { scope: "outer_suburb", cityLabel: declared };
    }
  }
  if (doc.city_slug && city.slug && doc.city_slug === city.slug) {
    return { scope: "exact", cityLabel: city.name || "" };
  }
  return { scope: "unknown", cityLabel: "" };
}

/**
 * Stable tier reorder for explicit-city queries ("coffee in Orlando"):
 *   0. Exact venue-name matches (if isExactVenue matches)
 *   1. Exact-city matches (postalCity / address city / locality matches query city)
 *   2. Unknown-locality docs (e.g., guides with no street city)
 *   3. Outer-suburb docs (e.g., St. Cloud when user asked for Orlando)
 * Annotates docs with non-destructive `cityScope` and `outerCity` metadata.
 */
export function prioritizeExplicitCityDocs(docs, city, { isExactVenue = null } = {}) {
  const list = Array.isArray(docs) ? docs : [];
  if (!city || city.source !== "query" || !list.length) return list;

  const exactVenue = [];
  const exactCity = [];
  const unknownCity = [];
  const outerSuburb = [];

  for (const doc of list) {
    if (!doc) continue;
    const match = classifyCityLocalityMatch(doc, city);
    const tagged = match.scope === "outer_suburb"
      ? { ...doc, cityScope: "outer_suburb", outerCity: match.cityLabel }
      : match.scope === "exact"
        ? { ...doc, cityScope: "exact" }
        : doc;
    if (typeof isExactVenue === "function" && isExactVenue(doc)) {
      exactVenue.push(tagged);
    } else if (match.scope === "exact") {
      exactCity.push(tagged);
    } else if (match.scope === "outer_suburb") {
      outerSuburb.push(tagged);
    } else {
      unknownCity.push(tagged);
    }
  }
  return [...exactVenue, ...exactCity, ...unknownCity, ...outerSuburb];
}

let _sortedCityEntries = null;
function sortedCityEntries() {
  if (_sortedCityEntries) return _sortedCityEntries;
  const rows = [];
  const seen = new Set();
  for (const entry of townTable()) {
    const base = COVERED_CITIES[entry.slug] || EVERGREEN_CITIES[entry.slug] || null;
    for (const form of entry.forms) {
      if (!form || form.length < 3) continue;
      const key = form + "::" + entry.slug;
      if (seen.has(key)) continue;
      seen.add(key);
      rows.push({
        form,
        slug: entry.slug,
        name: entry.name,
        lat: base && Number.isFinite(Number(base.lat)) ? Number(base.lat) : null,
        lng: base && Number.isFinite(Number(base.lng)) ? Number(base.lng) : null,
        state: (base && base.state) || "FL",
      });
    }
  }
  rows.sort((a, b) => b.form.length - a.form.length);
  _sortedCityEntries = rows;
  return rows;
}

function findCoveredCityInQuery(query) {
  const norm = townText(query);
  if (!norm) return null;
  const padded = " " + norm + " ";
  for (const entry of sortedCityEntries()) {
    if (padded.includes(" " + entry.form + " ")) {
      return {
        slug: entry.slug,
        name: entry.name,
        lat: entry.lat,
        lng: entry.lng,
        state: entry.state,
        source: "query",
      };
    }
  }
  return null;
}

/**
 * Pure deterministic extraction of city, budget, weekday, meal, and vibe
 * attributes from a natural-language search query. Zero I/O, zero LLM calls.
 */
export function extractQueryConstraints(query, { cityName = null } = {}) {
  const raw = String(query || "").trim();
  const lower = raw.toLowerCase();

  let city = findCoveredCityInQuery(raw);
  let citySource = city ? "query" : null;
  if (!city && cityName) {
    const ctxCity = findCoveredCityInQuery(cityName);
    if (ctxCity) {
      city = { ...ctxCity, source: "context" };
      citySource = "context";
    }
  }

  let maxDollars = null;
  const underMatch = raw.match(/\b(?:under|below|less\s+than|max(?:imum)?|up\s+to|budget(?:\s+of)?)\s*\$?\s*(\d{1,4})\b/i)
    || raw.match(/\$\s*(\d{1,4})\s*(?:or\s+less|max|budget|and\s+under)\b/i);
  if (underMatch) {
    const n = Number(underMatch[1]);
    if (Number.isFinite(n) && n > 0) maxDollars = n;
  }
  const free = /\bfree\b/i.test(lower) && !/\b(?:gluten|dairy|nut|peanut|shellfish|sugar|smoke|hassle|worry|stress)[\s-]*free\b/i.test(lower);
  const cheap = /\b(?:cheap|budget|affordable|inexpensive)\b/i.test(lower);
  const maxPriceLevel = free ? 0 : (maxDollars != null ? (maxDollars <= 30 ? 2 : maxDollars <= 100 ? 3 : 4) : (cheap ? 2 : null));

  let weekday = null;
  const tokens = lower.replace(/[^a-z0-9\s]/g, " ").split(/\s+/).filter(Boolean);
  for (const tok of tokens) {
    if (WEEKDAY_TOKEN_MAP[tok]) {
      weekday = WEEKDAY_TOKEN_MAP[tok];
      break;
    }
  }

  let meal = null;
  if (/\bdinner\b/i.test(lower)) meal = "dinner";
  else if (/\bbrunch\b/i.test(lower)) meal = "brunch";
  else if (/\bbreakfast\b/i.test(lower)) meal = "breakfast";
  else if (/\blunch\b/i.test(lower)) meal = "lunch";
  else if (/\b(?:coffee|cafes?|cafés?|espresso|latte)\b/i.test(lower)) meal = "coffee";

  const attributes = [];
  for (const def of ATTRIBUTE_PATTERNS) {
    if (def.rx.test(raw)) attributes.push(def.id);
  }

  const hasCompoundConstraints = Boolean(
    maxDollars != null || weekday || attributes.length > 0 || (meal && citySource === "query"),
  );

  return {
    query: raw,
    city,
    citySource,
    budget: { maxDollars, maxPriceLevel, free, cheap },
    weekday,
    meal,
    attributes,
    hasCompoundConstraints,
  };
}

/**
 * Checks whether a place's owned/opening hours confirm open, closed, or
 * unknown on a requested weekday ("monday".."sunday"). Never guesses.
 */
export function checkWeekdayOpen(hoursObj, weekday) {
  if (!weekday || !WEEKDAYS.includes(weekday)) return "unknown";
  if (!hoursObj || typeof hoursObj !== "object") return "unknown";

  const dayIdx = WEEKDAYS.indexOf(weekday);
  const descs = Array.isArray(hoursObj.weekdayDescriptions)
    ? hoursObj.weekdayDescriptions
    : Array.isArray(hoursObj.weekday_text)
      ? hoursObj.weekday_text
      : null;
  if (descs && descs.length) {
    const dayRx = new RegExp("^\\s*" + weekday + "\\b\\s*:?\\s*(.+)$", "i");
    for (const line of descs) {
      const m = String(line || "").match(dayRx);
      if (!m) continue;
      const body = m[1].trim().toLowerCase();
      if (/^closed\b/.test(body)) return "closed";
      if (/\d|open\s*24|24\s*hours/.test(body)) return "open";
    }
  }

  const periods = Array.isArray(hoursObj.periods) ? hoursObj.periods : null;
  if (periods && periods.length) {
    const openDays = new Set();
    for (const p of periods) {
      const d = p && p.open && Number(p.open.day);
      if (Number.isInteger(d) && d >= 0 && d <= 6) openDays.add(d);
    }
    if (openDays.size > 0) {
      return openDays.has(dayIdx) ? "open" : "closed";
    }
  }
  return "unknown";
}

function candidatePriceLevel(c) {
  if (!c || typeof c !== "object") return null;
  if (c.priceNum != null && c.priceNum !== "" && typeof c.priceNum !== "boolean" && Number.isFinite(Number(c.priceNum))) {
    return Number(c.priceNum);
  }
  const raw = String(c.priceLevel || c.price_level || "").toUpperCase();
  if (raw === "PRICE_LEVEL_FREE") return 0;
  if (raw === "PRICE_LEVEL_INEXPENSIVE" || raw === "$") return 1;
  if (raw === "PRICE_LEVEL_MODERATE" || raw === "$$") return 2;
  if (raw === "PRICE_LEVEL_EXPENSIVE" || raw === "$$$") return 3;
  if (raw === "PRICE_LEVEL_VERY_EXPENSIVE" || raw === "$$$$") return 4;
  return null;
}

function candidateNumericDollars(c) {
  if (!c || typeof c !== "object") return null;
  for (const key of ["priceDollars", "estimatedDinnerCost", "fromPrice", "price_dollars"]) {
    const raw = c[key];
    if (raw == null || raw === "" || typeof raw === "boolean") continue;
    const n = Number(raw);
    if (Number.isFinite(n) && n > 0) return n;
  }
  return null;
}

function candidateEvidenceText(c) {
  if (!c || typeof c !== "object") return "";
  return [
    c.name, c.title, c.primaryType, c.primary_type,
    ...(Array.isArray(c.types) ? c.types : []),
    ...(Array.isArray(c.google_types) ? c.google_types : []),
    ...(Array.isArray(c.tags) ? c.tags : []),
    c.summary, c.editorial, c.line, c.curatedNote, c.vibe,
  ].filter(Boolean).join(" ");
}

function candidateHoursRecord(c) {
  if (!c || typeof c !== "object") return null;
  return c.ownedHours || c.regularOpeningHours || c.oh || null;
}

/**
 * Evaluates hard budget constraints against a single candidate:
 *   - "ok": confirmed within budget
 *   - "over_budget": verified over budget (hard reject)
 *   - "unverified": missing or borderline price (never fabricate)
 */
export function evaluateBudgetConstraint(candidate, budget) {
  if (!budget || (!budget.free && budget.maxDollars == null && !budget.cheap)) return "ok";
  const dollars = candidateNumericDollars(candidate);
  const level = candidatePriceLevel(candidate);

  if (budget.free) {
    if (candidate.is_free === true || candidate.free === true || level === 0) return "ok";
    if (candidate.is_free === false || (level != null && level >= 1) || (dollars != null && dollars > 0)) return "over_budget";
    return "unverified";
  }
  if (budget.maxDollars != null) {
    if (dollars != null) return dollars <= budget.maxDollars ? "ok" : "over_budget";
    if (level != null) {
      if (budget.maxDollars <= 30) {
        if (level >= 3) return "over_budget";
        if (level <= 1) return "ok";
        return "unverified";
      }
      if (budget.maxDollars <= 100) {
        if (level >= 4) return "over_budget";
        if (level <= 2) return "ok";
        return "unverified"; // $$$ can exceed $100 for dinner; require confirmation
      }
      return "ok";
    }
    return "unverified";
  }
  if (budget.cheap) {
    if (level != null) return level <= 2 ? "ok" : "over_budget";
    return "unverified";
  }
  return "ok";
}

/**
 * Deterministic, fail-closed candidate partition for compound queries.
 * Preserves exact named matches first, enforces #3882 refused/allergen hooks,
 * separates unverified budget/hours/attributes into `needsConfirmation`, and
 * NEVER silently backfills rejected rows (`relaxed: false`).
 */
export function partitionCandidatesByConstraints(
  candidates,
  constraints,
  { exactVenueMatch = null, refusedCheck = null, strictCity = false } = {},
) {
  const list = Array.isArray(candidates) ? candidates : [];
  const c = constraints || {};
  const eligible = [];
  const needsConfirmation = [];
  const rejected = [];

  for (const item of list) {
    if (!item || typeof item !== "object") continue;
    const isExact = typeof exactVenueMatch === "function" && exactVenueMatch(item);

    // #3882 allergy/refusal safety applies unconditionally before everything else.
    if (typeof refusedCheck === "function" && refusedCheck(item)) {
      rejected.push({ id: item.id || item.place_id, candidate: item, reasons: ["refused_or_allergen"] });
      continue;
    }

    if (isExact) {
      eligible.push({ ...item, exactMatch: true, confirmationReasons: [] });
      continue;
    }

    const hardReasons = [];
    const confirmReasons = [];

    // 1. City / metro check
    let cityScope = null;
    let outerCity = null;
    if (c.city && c.citySource === "query") {
      const targetMetro = resolveSpatialMetro(c.city, c.city.name);
      const itemPt = Number.isFinite(Number(item.lat)) && Number.isFinite(Number(item.lng))
        ? { lat: Number(item.lat), lng: Number(item.lng) }
        : null;
      const itemMetro = resolveSpatialMetro(itemPt, item.postalCity || item.postal_city || item.address || item.locality || "");
      if (targetMetro && itemMetro && areDistinctMetros(targetMetro.id, itemMetro.id)) {
        hardReasons.push("wrong_city");
      } else {
        const locMatch = classifyCityLocalityMatch(item, c.city);
        cityScope = locMatch.scope;
        if (locMatch.scope === "outer_suburb") {
          outerCity = locMatch.cityLabel;
          if (strictCity) hardReasons.push("outer_suburb");
        }
      }
    }

    // 2. Meal / activity check
    if (c.meal === "dinner") {
      const pType = String(item.primaryType || item.primary_type || "").toLowerCase();
      if (DINNER_EXCLUDE_PRIMARY.has(pType)) hardReasons.push("wrong_activity");
    }

    // 3. Budget check (fail-closed, zero fabrication)
    const budgetVerdict = evaluateBudgetConstraint(item, c.budget);
    if (budgetVerdict === "over_budget") hardReasons.push("over_budget");
    else if (budgetVerdict === "unverified") confirmReasons.push("price_unverified");

    // 4. Weekday hours check (fail-closed, zero fabrication)
    if (c.weekday) {
      const hoursVerdict = checkWeekdayOpen(candidateHoursRecord(item), c.weekday);
      if (hoursVerdict === "closed") hardReasons.push("closed_on_requested_day");
      else if (hoursVerdict === "unknown") confirmReasons.push("hours_unverified");
    }

    // 5. Requested attributes (e.g. historic, romantic)
    if (Array.isArray(c.attributes) && c.attributes.length) {
      const text = candidateEvidenceText(item);
      for (const attr of c.attributes) {
        const def = ATTRIBUTE_PATTERNS.find((a) => a.id === attr);
        if (def && !def.evidenceRx.test(text)) {
          confirmReasons.push("attribute_unverified:" + attr);
        }
      }
    }

    if (hardReasons.length) {
      rejected.push({ id: item.id || item.place_id, candidate: item, reasons: hardReasons });
      continue;
    }

    const enriched = {
      ...item,
      ...(cityScope ? { cityScope } : {}),
      ...(outerCity ? { outerCity } : {}),
      confirmationReasons: confirmReasons,
    };
    if (confirmReasons.length) needsConfirmation.push(enriched);
    else eligible.push(enriched);
  }

  // Exact-city matches precede outer suburbs within both lists.
  const byCityScope = (a, b) => {
    const rank = (x) => (x.exactMatch ? 0 : x.cityScope === "exact" ? 1 : x.cityScope === "outer_suburb" ? 3 : 2);
    return rank(a) - rank(b);
  };
  eligible.sort(byCityScope);
  needsConfirmation.sort(byCityScope);

  return {
    eligible,
    needsConfirmation,
    rejected,
    relaxed: false,
  };
}

export { searchRecoveryState } from "./searchRecovery.js";
